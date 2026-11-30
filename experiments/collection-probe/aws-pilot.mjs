import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

// One-off experiment only: no scheduler, production connection or application secrets.
// Credentials stay in the operator's existing AWS CLI configuration.
const exec = promisify(execFile);
const arg = name => process.argv.find(value => value.startsWith(`--${name}=`))?.slice(name.length + 3);
const account = arg('account'), region = arg('region') || 'us-east-2';
if (process.argv.includes('--help') || !process.argv.includes('--run')) {
  console.log('One-off AWS collection trial. Creates temporary ECR/ECS/logging/execution-role/network resources, runs one task, downloads evidence and removes its resources.\nBuild highlander-collection-probe:pilot first.\nRun: node experiments/collection-probe/aws-pilot.mjs --run --account=YOUR_12_DIGIT_ACCOUNT --region=us-east-2\nRequires an existing default VPC/public subnet. No NAT gateway, inbound access, task role, application credentials or recurring service. Paid AWS task/image/log/network usage applies while the experiment runs.');
  process.exit(0);
}
if (!/^\d{12}$/.test(account || '') || !/^[a-z]{2}-[a-z]+-\d$/.test(region)) throw new Error('Explicit valid account and region required.');
const name = `highlander-probe-${randomUUID().slice(0,8)}`;
const directory = path.resolve('.tmp/collection-probes',name);
await fs.mkdir(directory,{recursive:true,mode:0o700});
const aws = async args => {
  const {stdout} = await exec('aws',[...args,'--region',region,'--no-cli-pager','--output','json'],{timeout:120000,maxBuffer:2*1024*1024,env:{...process.env,AWS_PAGER:''}});
  return stdout.trim() ? JSON.parse(stdout) : {};
};
const save = async (file,value) => fs.writeFile(path.join(directory,file),JSON.stringify(value,null,2)+'\n',{mode:0o600});
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
const identity = await aws(['sts','get-caller-identity']);
if (identity.Account !== account) throw new Error('AWS account does not match the explicit account guard.');
const vpcs = await aws(['ec2','describe-vpcs','--filters','Name=is-default,Values=true']);
if (vpcs.Vpcs.length !== 1) throw new Error('Exactly one existing default VPC required; pilot does not create a VPC.');
const vpc = vpcs.Vpcs[0].VpcId;
const subnets = await aws(['ec2','describe-subnets','--filters',`Name=vpc-id,Values=${vpc}`]);
const subnet = subnets.Subnets.find(s => s.MapPublicIpOnLaunch && s.State === 'available');
if (!subnet) throw new Error('Existing default public subnet required.');
await exec('docker',['image','inspect','highlander-collection-probe:pilot'],{timeout:10000});
const receipt = {name,account,region,startedAt:new Date().toISOString(),vpc,subnet:subnet.SubnetId,resources:{},cleanup:[],scope:'One disposable Fargate task; no app credentials, ingestion, schedules or publication'};
await save('receipt.json',receipt);
let dockerConfig;
const cleanup = async (label,action) => {
  try { await action(); receipt.cleanup.push({resource:label,removed:true}); }
  catch (error) { receipt.cleanup.push({resource:label,removed:false,error:error.message.split('\n')[0]}); process.exitCode=1; }
  await save('receipt.json',receipt);
};
try {
  console.log(`Creating disposable trial ${name} in ${region}.`);
  const repository = await aws(['ecr','create-repository','--repository-name',name,'--image-tag-mutability','IMMUTABLE','--image-scanning-configuration','scanOnPush=true']);
  receipt.resources.repository=repository.repository.repositoryUri;
  await save('receipt.json',receipt);
  const image = `${repository.repository.repositoryUri}:pilot`;
  dockerConfig=await fs.mkdtemp(path.join(os.tmpdir(),'highlander-probe-docker-'));
  const context = (await exec('docker',['context','show'])).stdout.trim();
  const contextInfo = JSON.parse((await exec('docker',['context','inspect',context])).stdout);
  const dockerArgs = ['--config',dockerConfig,'--host',contextInfo[0].Endpoints.docker.Host];
  const registry = repository.repository.repositoryUri.split('/')[0];
  // Pipe the short-lived ECR token directly; never write it to evidence or command arguments.
  const password = (await exec('aws',['ecr','get-login-password','--region',region],{timeout:30000})).stdout;
  await new Promise((resolve,reject) => {
    const child = execFile('docker',[...dockerArgs,'login','--username','AWS','--password-stdin',registry],{timeout:30000},error => error ? reject(new Error('ECR login failed.')) : resolve());
    child.stdin.end(password);
  });
  await exec('docker',['tag','highlander-collection-probe:pilot',image]);
  console.log('Uploading the isolated probe image.');
  await exec('docker',[...dockerArgs,'push',image],{timeout:300000,maxBuffer:1024*1024});
  await aws(['logs','create-log-group','--log-group-name',name]); receipt.resources.logGroup=name;
  await save('receipt.json',receipt);
  await aws(['logs','put-retention-policy','--log-group-name',name,'--retention-in-days','1']);
  const trust = {Version:'2012-10-17',Statement:[{Effect:'Allow',Principal:{Service:'ecs-tasks.amazonaws.com'},Action:'sts:AssumeRole'}]};
  const role = await aws(['iam','create-role','--role-name',name,'--assume-role-policy-document',JSON.stringify(trust)]);
  receipt.resources.role=role.Role.Arn; await save('receipt.json',receipt);
  const policy = {Version:'2012-10-17',Statement:[
    {Effect:'Allow',Action:['ecr:GetAuthorizationToken'],Resource:'*'},
    {Effect:'Allow',Action:['ecr:BatchGetImage','ecr:GetDownloadUrlForLayer','ecr:BatchCheckLayerAvailability'],Resource:repository.repository.repositoryArn},
    {Effect:'Allow',Action:['logs:CreateLogStream','logs:PutLogEvents'],Resource:`arn:aws:logs:${region}:${account}:log-group:${name}:log-stream:*`},
  ]};
  await aws(['iam','put-role-policy','--role-name',name,'--policy-name','probe-execution','--policy-document',JSON.stringify(policy)]);
  await aws(['ecs','create-cluster','--cluster-name',name]); receipt.resources.cluster=name; await save('receipt.json',receipt);
  const group = await aws(['ec2','create-security-group','--vpc-id',vpc,'--group-name',name,'--description','Disposable outbound-only public-source collection probe']);
  receipt.resources.securityGroup=group.GroupId; await save('receipt.json',receipt);
  await aws(['ec2','revoke-security-group-egress','--group-id',group.GroupId,'--ip-permissions',JSON.stringify([{IpProtocol:'-1',IpRanges:[{CidrIp:'0.0.0.0/0'}]}])]);
  await aws(['ec2','authorize-security-group-egress','--group-id',group.GroupId,'--ip-permissions',JSON.stringify([{IpProtocol:'tcp',FromPort:443,ToPort:443,IpRanges:[{CidrIp:'0.0.0.0/0'}]}])]);
  const definition = {family:name,requiresCompatibilities:['FARGATE'],networkMode:'awsvpc',cpu:'512',memory:'1024',executionRoleArn:role.Role.Arn,
    runtimePlatform:{cpuArchitecture:'X86_64',operatingSystemFamily:'LINUX'},containerDefinitions:[{name:'probe',image,essential:true,user:'1000:1000',
      command:['--host-label=aws-fargate','--output=/tmp/collection-probes','--json-stdout'],
      linuxParameters:{initProcessEnabled:true,capabilities:{drop:['ALL']}},
      logConfiguration:{logDriver:'awslogs',options:{'awslogs-group':name,'awslogs-region':region,'awslogs-stream-prefix':'pilot'}}}]};
  const definitionFile=path.join(directory,'task-definition.json');await save('task-definition.json',definition);
  const registered=await aws(['ecs','register-task-definition','--cli-input-json',`file://${definitionFile}`]);
  receipt.resources.taskDefinition=registered.taskDefinition.taskDefinitionArn;await save('receipt.json',receipt);
  await sleep(10000); // Allow the new execution role to propagate before the single launch.
  const launched=await aws(['ecs','run-task','--cluster',name,'--task-definition',receipt.resources.taskDefinition,'--launch-type','FARGATE','--count','1',
    '--network-configuration',JSON.stringify({awsvpcConfiguration:{subnets:[subnet.SubnetId],securityGroups:[group.GroupId],assignPublicIp:'ENABLED'}})]);
  await save('launch.json',launched);
  if (launched.failures?.length || launched.tasks?.length !== 1) throw new Error('AWS did not launch exactly one trial task.');
  receipt.resources.task=launched.tasks[0].taskArn;await save('receipt.json',receipt);
  const deadline=Date.now()+600000;let task,lastStatus;
  while (Date.now()<deadline) {
    task=(await aws(['ecs','describe-tasks','--cluster',name,'--tasks',receipt.resources.task])).tasks[0];
    if (task.lastStatus!==lastStatus) console.log(`AWS task: ${lastStatus=task.lastStatus}`);
    if (task.lastStatus==='STOPPED') break;
    await sleep(5000);
  }
  if (task?.lastStatus!=='STOPPED') throw new Error('Trial exceeded ten minutes; stopping during cleanup.');
  await save('task-result.json',task);
  const stream=`pilot/probe/${receipt.resources.task.split('/').pop()}`;
  let report;
  for(let i=0;i<6&&!report;i++) {
    const logs=await aws(['logs','get-log-events','--log-group-name',name,'--log-stream-name',stream,'--start-from-head']);
    await save('cloudwatch-events.json',logs);
    const event=logs.events.find(e=>e.message.startsWith('COLLECTION_PROBE_REPORT '));
    if(event)report=JSON.parse(event.message.slice('COLLECTION_PROBE_REPORT '.length));else await sleep(5000);
  }
  if(!report)throw new Error('No complete probe report received; inspect saved task/log receipts.');
  await save('report.json',report);
  for(const result of report.results)console.log(JSON.stringify({source:result.source,method:result.method,httpStatus:result.httpStatus,outcome:result.outcome,records:result.records.length}));
  receipt.completedAt=new Date().toISOString();
} catch(error) {
  receipt.error=error.message.split('\n')[0];process.exitCode=1;
  console.error(`Trial failed: ${receipt.error}`);
} finally {
  console.log('Removing temporary AWS resources.');
  if(receipt.resources.task)await cleanup('task',async()=>{
    const task=(await aws(['ecs','describe-tasks','--cluster',name,'--tasks',receipt.resources.task])).tasks[0];
    if(task?.lastStatus!=='STOPPED')await aws(['ecs','stop-task','--cluster',name,'--task',receipt.resources.task,'--reason','Disposable collection probe cleanup']);
    for(let i=0;i<24;i++){const current=(await aws(['ecs','describe-tasks','--cluster',name,'--tasks',receipt.resources.task])).tasks[0];if(!current||current.lastStatus==='STOPPED')return;await sleep(5000);}throw new Error('Task stop not confirmed.');
  });
  if(receipt.resources.taskDefinition)await cleanup('task definition',async()=>{await aws(['ecs','deregister-task-definition','--task-definition',receipt.resources.taskDefinition]);await aws(['ecs','delete-task-definitions','--task-definitions',receipt.resources.taskDefinition]);});
  if(receipt.resources.cluster)await cleanup('cluster',()=>aws(['ecs','delete-cluster','--cluster',name]));
  if(receipt.resources.securityGroup)await cleanup('security group',async()=>{for(let i=0;i<24;i++){try{return await aws(['ec2','delete-security-group','--group-id',receipt.resources.securityGroup]);}catch(error){if(!error.message.includes('DependencyViolation'))throw error;await sleep(5000);}}throw new Error('Network attachment still present.');});
  if(receipt.resources.role)await cleanup('execution role',async()=>{await aws(['iam','delete-role-policy','--role-name',name,'--policy-name','probe-execution']);await aws(['iam','delete-role','--role-name',name]);});
  if(receipt.resources.repository)await cleanup('image repository',()=>aws(['ecr','delete-repository','--repository-name',name,'--force']));
  if(receipt.resources.logGroup)await cleanup('log group',()=>aws(['logs','delete-log-group','--log-group-name',name]));
  if(dockerConfig)await fs.rm(dockerConfig,{recursive:true,force:true});
  receipt.cleanedUpAt=new Date().toISOString();await save('receipt.json',receipt);
  console.log(`Evidence: ${directory}`);
  if(receipt.cleanup.some(item=>!item.removed))console.error('Some trial resources need cleanup; see receipt.json.');
}
