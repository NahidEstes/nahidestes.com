"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { BookOpen, CalendarClock, Camera, FolderKanban, LayoutDashboard, LogOut, Mail, Map, Menu, MessageSquare, Settings, Tags, Trash2, Users, X } from "lucide-react";
import { apiRequest } from "./admin-types";
import type { AdminRole } from "./admin-types";

const contentNavigation = [
  ["Dashboard", "/admin", "dashboard", LayoutDashboard],
  ["Posts", "/admin/posts", "posts", BookOpen],
  ["Projects", "/admin/projects", "projects", FolderKanban],
  ["Photography", "/admin/photography", "photography", Camera],
  ["Places & Culture", "/admin/places", "places", Map],
  ["Comments", "/admin/comments", "comments", MessageSquare],
  ["Scheduled", "/admin/scheduled", "scheduled", CalendarClock],
] as const;
const adminNavigation = [
  ["Categories", "/admin/categories", "categories", Tags],
  ["Subscribers", "/admin/subscribers", "subscribers", Users],
  ["Messages", "/admin/messages", "messages", Mail],
  ["Trash", "/admin/trash", "trash", Trash2],
  ["Content health", "/admin/health", "health", LayoutDashboard],
  ["Redirects", "/admin/redirects", "redirects", Map],
  ["Topics & destinations", "/admin/curated", "curated", Map],
  ["Homepage", "/admin/homepage", "homepage", LayoutDashboard],
  ["Work with me", "/admin/services", "services", FolderKanban],
  ["Settings", "/admin/settings", "settings", Settings],
] as const;

export function AdminSidebar({ section, role }: { section: string; role: AdminRole }) {
  const navigation = role === "admin" ? [...contentNavigation, ...adminNavigation] : contentNavigation;
  const [pendingComments, setPendingComments] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { if (role !== "admin") return; const refresh = () => { void apiRequest<{ unread: number }>("/api/admin/inbox?limit=1").then((result) => { if (result.ok) setUnreadMessages(result.data.unread); }); }; refresh(); window.addEventListener("nahid-inbox", refresh); return () => window.removeEventListener("nahid-inbox", refresh); }, [role]);
  useEffect(() => { void apiRequest<{ statusCounts: { pending: number } }>("/api/admin/comments?status=pending&limit=1").then((result) => { if (result.ok) setPendingComments(result.data.statusCounts.pending); }); }, []);
  return <aside className="admin-sidebar"><div className="admin-sidebar-heading"><Link className="brand" href="/">NAHID ESTES</Link><button className="admin-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="admin-sidebar-links" onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X size={18}/> : <Menu size={18}/>} {menuOpen ? "Close menu" : "Menu"}</button></div><div id="admin-sidebar-links" className="admin-sidebar-links" data-open={menuOpen}><nav className="admin-nav" aria-label="Admin navigation">{navigation.map(([label, href, key, Icon]) => <Link key={href} href={href} aria-current={section === key ? "page" : undefined} onClick={() => setMenuOpen(false)} className={section === key ? "active" : ""}><Icon size={17}/>{label}{key === "messages" && unreadMessages > 0 && <span className="admin-nav-count" aria-label={`${unreadMessages} unread messages`}>{unreadMessages > 99 ? "99+" : unreadMessages}</span>}{key === "comments" && pendingComments > 0 && <span className="admin-nav-count" aria-label={`${pendingComments} pending comments`}>{pendingComments > 99 ? "99+" : pendingComments}</span>}</Link>)}</nav><div className="admin-nav logout"><button type="button" onClick={() => signOut({ callbackUrl: "/admin/login" })}><LogOut size={17}/>Logout</button></div></div></aside>;
}
