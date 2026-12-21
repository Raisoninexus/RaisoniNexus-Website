// TEST FIXTURES ONLY — fake rows used to drive the UI offline. Never imported by site code.
const iso = (d) => new Date(Date.now() + d * 864e5).toISOString();
export const branches = [
  { id: 'b1', name: 'Computer Science and Engineering - Artificial Intelligence and Machine Learning', short_name: 'CSE AIML', description: 'AI and ML', is_active: true },
  { id: 'b2', name: 'Computer Engineering', short_name: 'COE', description: 'Computer engineering', is_active: true },
  { id: 'b3', name: 'Mechanical Engineering', short_name: 'Mechanical', description: 'Mechanical', is_active: true }
];
export const semesters = Array.from({ length: 8 }, (_, i) => ({ id: `s${i + 1}`, name: `Semester ${i + 1}`, number: i + 1 }));
export const subjects = [
  { id: 'sub1', name: 'Engineering Mathematics II', subject_code: 'MA201', branch_id: 'b1', semester_id: 's2', is_active: true },
  { id: 'sub2', name: 'Digital Logic Design', subject_code: 'CS202', branch_id: 'b1', semester_id: 's2', is_active: true },
  { id: 'sub3', name: 'Data Structures', subject_code: 'CS301', branch_id: 'b2', semester_id: 's3', is_active: true }
];
const types = ['Notes', 'PYQ', 'Question Bank', 'Assignment', 'Lab Manual', 'Syllabus'];
export const resources = Array.from({ length: 30 }, (_, i) => ({
  id: `r${i + 1}`, title: `${['Digital Logic Design', 'Engineering Mathematics II', 'Data Structures'][i % 3]} ${types[i % 6]} ${i + 1}`,
  description: 'Fixture description for UI testing.', branch_id: ['b1', 'b1', 'b2'][i % 3], semester_id: ['s2', 's2', 's3'][i % 3], subject_id: ['sub2', 'sub1', 'sub3'][i % 3],
  resource_type: types[i % 6], academic_year: i % 2 ? '2024-25' : '2023-24', unit: `Unit ${(i % 5) + 1}`, file_url: `resources/f${i}.pdf`, file_name: `f${i}.pdf`, file_type: 'pdf', file_size: 1048576 * 2,
  download_count: 100 - i * 3, status: 'published', created_at: iso(-i), tags: ['exam']
}));
export const notices = [
  { id: 'n1', title: 'End semester guidelines released', description: 'Read the exam instructions.', category: 'Notice', priority: 'high', published: true, expiry_date: null, created_at: iso(-1) },
  { id: 'n2', title: 'Library timing change', description: 'Open till 8 PM.', category: 'Announcement', priority: 'normal', published: true, expiry_date: null, created_at: iso(-3) }
];
export const events = [
  { id: 'e1', title: 'Hackathon 2027', description: '24-hour build sprint.', category: 'Hackathon', location: 'Seminar Hall', starts_at: iso(10), ends_at: iso(11), capacity: 100, registration_open: true, published: true, created_at: iso(-2) },
  { id: 'e2', title: 'Resume workshop', description: 'Placement prep.', category: 'Workshop', location: 'Lab 4', starts_at: iso(3), ends_at: iso(3), capacity: null, registration_open: true, published: true, created_at: iso(-1) }
];
export const opportunities = [
  { id: 'o1', title: 'Frontend Intern', organization: 'Acme Labs', kind: 'Internship', description: 'Build UIs.', location: 'Pune', mode: 'Hybrid', deadline: iso(14).slice(0, 10), apply_url: 'https://example.com/apply', published: true, created_at: iso(-2) }
];
export const projects = [
  { id: 'p1', user_id: 'u9', author_name: 'Asha K', title: 'Smart Attendance', summary: 'Face recognition attendance for classrooms.', tags: ['AI', 'Python'], repo_url: 'https://github.com/example/attendance', demo_url: null, status: 'published', created_at: iso(-4) }
];
export const discussions = [
  { id: 'd1', user_id: 'u9', author_name: 'Asha K', title: 'Best way to prepare for DLD?', body: 'Any tips for the mid sem?', category: 'Doubt', status: 'published', created_at: iso(-1) }
];
export const student = { id: 'u1', email: 'mohit@example.com' };
export const profiles = [{ id: 'u1', name: 'Mohit Rathod', email: 'mohit@example.com', branch_id: 'b1', semester_id: 's2', role: 'student', is_active: true, created_at: iso(-60) }];
export const admin = { id: 'a1', email: 'admin@example.com' };
export const adminProfile = { id: 'a1', name: 'Admin User', email: 'admin@example.com', role: 'admin', is_active: true, created_at: iso(-200) };
const ser = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'function' ? '@fn:' + String(v) : v])); // functions can't cross the Playwright boundary
export function seed({ asUser = null, extra = {} } = {}) {
  const tables = { branches, semesters, subjects, resources, notices, events, opportunities, projects, discussions, discussion_replies: [], profiles: [...profiles, adminProfile],
    bookmarks: [], downloads: [], resource_views: [], event_registrations: [], study_tasks: [], daily_goals: [], focus_sessions: [], project_likes: [], material_requests: [], resource_reports: [], platform_settings: [], admin_audit_logs: [], ...extra };
  const user = asUser === 'student' ? student : asUser === 'admin' ? admin : null;
  const out = {
    tables: JSON.parse(JSON.stringify(tables)), user, profile: user && tables.profiles.find((p) => p.id === user.id),
    accounts: { 'mohit@example.com': student, 'admin@example.com': admin },
    rpc: { record_admin_audit: null, admin_set_student_active: (a) => { const p = window.__FAKE.tables.profiles.find((x) => x.id === a.p_user); if (p) p.is_active = a.p_active; return null; }, event_registration_counts: [{ event_id: 'e1', registrations: 12 }], project_like_counts: [{ project_id: 'p1', likes: 3 }],
      get_admin_dashboard_metrics: { resources: 30, downloads: 410, students: 128, new_students_30_days: 20, branches: 3, subjects: 3 },
      get_admin_analytics: (a) => ({ days: a?.p_days || 30, registrations_by_day: Array.from({ length: a?.p_days || 30 }, (_, i) => ({ day: new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10), count: i % 4 })), downloads_by_day: Array.from({ length: a?.p_days || 30 }, (_, i) => ({ day: new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10), count: (i * 3) % 11 })), views_by_day: [], downloads_by_type: [{ type: 'PYQ', count: 120 }, { type: 'Notes', count: 90 }], top_resources: [{ id: 'r1', title: 'Digital Logic Design Notes 1', type: 'Notes', downloads: 44 }], active_users: 42, new_students: 20, downloads: 410, views: 900, upcoming_events: 2, event_registrations: 12 }) },
    functions: { 'admin-users': { authStatus: {} }, 'download-resource': (b) => ({ ok: true, url: 'https://example.test/signed.pdf', fileName: 'file.pdf', mode: b?.mode }) }, log: []
  };
  out.rpc = ser(out.rpc); out.functions = ser(out.functions);
  return out;
}
