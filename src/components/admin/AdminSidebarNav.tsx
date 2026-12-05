'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';

import { filterAdminNavSections, type AdminNavSection } from '@/lib/admin-navigation';
import { ActionTooltip } from '@/components/shared/ActionTooltip';
import { AdminNavIcon } from './AdminNavIcon';

const SIDEBAR_SECTION_STATE_KEY = 'hl-admin-sidebar-sections';

function isActivePath(pathname: string, href: string) {
  if (href === '/admin') {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminSidebarNav({
  sections,
  collapsed = false,
  draggable: allowDrag = false,
  draggedHref = null,
  draggedSectionTitle = null,
  onDragStart,
  onDragEnd,
  onSectionDragStart,
  onSectionDragEnd,
  onMoveItem,
  onMoveSection,
}: {
  sections: ReadonlyArray<AdminNavSection>;
  collapsed?: boolean;
  draggable?: boolean;
  draggedHref?: string | null;
  draggedSectionTitle?: string | null;
  onDragStart?: (href: string) => void;
  onDragEnd?: () => void;
  onSectionDragStart?: (title: string) => void;
  onSectionDragEnd?: () => void;
  onMoveItem?: (sourceHref: string, targetHref: string | null, targetSectionTitle: string) => void;
  onMoveSection?: (sourceTitle: string, targetTitle: string) => void;
}) {
  const pathname = usePathname();
  const [filterQuery, setFilterQuery] = useState('');
  const [dragOverSection, setDragOverSection] = useState<string | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const isFiltering = !collapsed && filterQuery.trim().length > 0;
  const visibleSections = isFiltering ? filterAdminNavSections(sections, filterQuery) : sections;
  const draggable = allowDrag && !isFiltering;
  const activeChildParents = new Set(
    sections.flatMap((section) => section.items)
      .filter((item) => item.children?.some((child) => isActivePath(pathname, child.href)))
      .map((item) => item.href)
  );

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SIDEBAR_SECTION_STATE_KEY);
      if (stored) {
        setCollapsedSections(JSON.parse(stored) as Record<string, boolean>);
      }
    } catch {
      // Ignore malformed browser storage and keep defaults.
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_SECTION_STATE_KEY, JSON.stringify(collapsedSections));
    } catch {
      // Ignore storage failures.
    }
  }, [collapsedSections]);

  function toggleSection(title: string) {
    setCollapsedSections((current) => ({
      ...current,
      [title]: !current[title],
    }));
  }

  return (
    <nav className="admin-sidebar-nav" aria-label="Admin navigation">
      {!collapsed ? (
        <label className="admin-list-filter">
          <span className="admin-list-filter-label">Filter menu</span>
          <input
            type="search"
            className="admin-list-filter-input"
            value={filterQuery}
            onChange={(event) => setFilterQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !event.nativeEvent.isComposing && filterQuery) {
                event.preventDefault();
                setFilterQuery('');
              }
            }}
          />
        </label>
      ) : null}
      <p aria-live="polite" aria-atomic="true" className={isFiltering && !visibleSections.length ? 'admin-sidebar-empty' : 'sr-only'}>
        {isFiltering && !visibleSections.length ? 'No matching menu items.' : ''}
      </p>
      {visibleSections.map((section) => {
        const hasActiveItem = section.items.some((item) =>
          isActivePath(pathname, item.href) || activeChildParents.has(item.href)
        );
        const isSectionCollapsed = !collapsed && !isFiltering && !hasActiveItem && collapsedSections[section.title] === true;

        return (
          <div
            key={section.title}
            className={`admin-sidebar-section ${draggable && dragOverSection === section.title ? 'is-drop-target' : ''} ${isSectionCollapsed ? 'is-collapsed' : ''}`}
            onDragOver={(event) => {
              if (!draggable || (!draggedHref && !draggedSectionTitle)) {
                return;
              }

              event.preventDefault();
              setDragOverSection(section.title);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setDragOverSection((current) => (current === section.title ? null : current));
              }
            }}
            onDrop={(event) => {
              if (!draggable || (!draggedHref && !draggedSectionTitle)) {
                return;
              }

              event.preventDefault();
              if (draggedSectionTitle && draggedSectionTitle !== section.title) {
                onMoveSection?.(draggedSectionTitle, section.title);
                onSectionDragEnd?.();
              } else if (draggedHref) {
                onMoveItem?.(draggedHref, null, section.title);
                onDragEnd?.();
              }
              setDragOverSection(null);
            }}
          >
            {isFiltering ? (
              <div className="admin-sidebar-section-label admin-sidebar-section-title">{section.title}</div>
            ) : !collapsed ? (
              <button
                type="button"
                className="admin-sidebar-section-toggle"
                onClick={() => toggleSection(section.title)}
                draggable={draggable}
                onDragStart={() => onSectionDragStart?.(section.title)}
                onDragEnd={() => onSectionDragEnd?.()}
                aria-expanded={!isSectionCollapsed}
                aria-controls={`admin-sidebar-section-${section.title}`}
              >
                <span className="admin-sidebar-section-heading">
                  <span className="admin-sidebar-section-title">{section.title}</span>
                  {isSectionCollapsed ? (
                    <span className="admin-sidebar-section-status">
                      {section.items.length} hidden
                    </span>
                  ) : null}
                </span>
                <span className="admin-sidebar-section-toggle-icon" aria-hidden="true">
                  {isSectionCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
                </span>
              </button>
            ) : null}
            {!isSectionCollapsed ? (
              <div
                id={`admin-sidebar-section-${section.title}`}
                className="admin-sidebar-section-list"
              >
                {section.items.map((item) => {
                  const isActive = isActivePath(pathname, item.href) && !activeChildParents.has(item.href);
                  const isDragged = draggable && draggedHref === item.href;

                  return (
                    <div key={item.href} className="admin-sidebar-item">
                      <ActionTooltip text={item.label} enabled={collapsed} className="admin-sidebar-tooltip">
                      <Link
                        href={item.href}
                        draggable={draggable}
                        onDragStart={() => onDragStart?.(item.href)}
                        onDragEnd={() => onDragEnd?.()}
                        onDragOver={(event) => {
                          if (!draggable || !draggedHref || draggedHref === item.href) {
                            return;
                          }

                          event.preventDefault();
                        }}
                        onDrop={(event) => {
                          if (!draggable || !draggedHref || draggedHref === item.href) {
                            return;
                          }

                          event.preventDefault();
                          event.stopPropagation();
                          onMoveItem?.(draggedHref, item.href, section.title);
                          setDragOverSection(null);
                          onDragEnd?.();
                        }}
                        className={`admin-sidebar-link ${isActive ? 'is-active' : ''} ${isDragged ? 'is-dragged' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        aria-label={item.label}
                      >
                        {draggable ? (
                          <span className="admin-sidebar-link-grip" aria-hidden="true">
                            <GripVertical className="h-3.5 w-3.5" />
                          </span>
                        ) : null}
                        <AdminNavIcon href={item.href} />
                        <span className="admin-sidebar-link-label">{item.label}</span>
                      </Link>
                      </ActionTooltip>
                      {item.children?.length ? (
                        <ul className="admin-sidebar-submenu" aria-label={`${item.label} submenu`}>
                          {item.children.map((child) => {
                            const isChildActive = isActivePath(pathname, child.href);
                            return (
                              <li key={child.href}>
                                <ActionTooltip text={child.label} enabled={collapsed} className="admin-sidebar-tooltip">
                                <Link
                                  href={child.href}
                                  className={`admin-sidebar-link admin-sidebar-sublink ${isChildActive ? 'is-active' : ''}`}
                                  aria-current={isChildActive ? 'page' : undefined}
                                  aria-label={child.label}
                                >
                                  <AdminNavIcon href={child.href} />
                                  <span className="admin-sidebar-link-label">{child.label}</span>
                                </Link>
                                </ActionTooltip>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
