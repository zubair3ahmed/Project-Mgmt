-- StructFlow reference schema (PostgreSQL). Generated from src/design-system/backendSpec.js
-- Run: npm run docs:backend

-- People who work at the firm. Admin-managed. Also the assignee/reporter/manager pool.
create table staff (
  id text primary key,
  name text not null,
  role text not null,
  department text,
  email text not null unique,
  phone text,
  avatar text,
  hourly_rate numeric(14,2),
  monthly_salary numeric(14,2),
  join_date date,
  status text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (department in ('RCC', 'Steel', 'Detailing')),
  check (status in ('active', 'inactive'))
);

-- Companies that commission projects.
create table clients (
  id text primary key,
  name text not null,
  contact text,
  email text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ordered delivery stages every project moves through (Work Order, Framing Layout, Stage 1 ...).
create table project_stages (
  id text primary key,
  name text not null,
  sort_order integer not null,
  optional boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A client engagement. Progress is derived from currentStage.
create table projects (
  id text primary key,
  name text not null,
  client_id text not null,
  type text not null,
  location text not null,
  country text not null,
  currency text not null,
  fx_rate numeric(14,2),
  priority text not null,
  status text not null,
  start_date date,
  end_date date,
  contract_value numeric(14,2),
  description text,
  manager_id text not null,
  created_by_id text,
  access jsonb,
  current_stage text,
  progress integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (type in ('Residential', 'Commercial', 'Industrial', 'Institutional', 'Infrastructure')),
  check (priority in ('low', 'medium', 'high', 'urgent')),
  check (status in ('planning', 'in-progress', 'on-hold', 'completed'))
);

-- Unit of work assigned to one person. Changes to status, assignee, priority and due date must write a TaskComment of type "system".
create table tasks (
  id text primary key,
  title text not null,
  description text,
  project_id text not null,
  assignee_id text not null,
  reporter_id text,
  status text not null,
  priority text not null,
  type text not null,
  created_date date,
  due_date date,
  completed_date date,
  department text not null,
  sqft numeric(8,2),
  tonnage numeric(8,2),
  estimated_hours numeric(8,2),
  logged_hours numeric(8,2),
  tags text[],
  milestone_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status in ('backlog', 'todo', 'in-progress', 'review', 'done')),
  check (priority in ('low', 'medium', 'high', 'urgent')),
  check (type in ('design', 'drafting', 'review', 'analysis', 'estimation', 'report', 'site-visit', 'coordination')),
  check (department in ('RCC', 'Steel', 'Detailing'))
);

-- Comments and the automatic history feed. type=system entries are written by the server.
create table task_comments (
  id text primary key,
  task_id text not null,
  type text not null,
  author_id text,
  author_name text not null,
  text text not null,
  edited boolean,
  timestamp timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (type in ('comment', 'system'))
);

-- Files attached to a task. Upload with multipart/form-data, store in object storage, return the URL.
create table task_attachments (
  id text primary key,
  task_id text not null,
  name text not null,
  size integer not null,
  mime_type text,
  url text not null,
  added_by_id text,
  added_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Time a person spent: a job time slot (type=job) or a call (type=call). Creating, editing or deleting a job entry must recompute Task.loggedHours. Calls have no project, task or note.
create table time_logs (
  id text primary key,
  staff_id text not null,
  type text not null,
  mode text,
  project_id text,
  task_id text,
  date date not null,
  start text not null,
  "end" text not null,
  hours numeric(8,2),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (type in ('job', 'call')),
  check (mode in ('desk', 'away'))
);

-- Project stage. weightage % of contractValue is the payment due when it is complete. Staff with write access and admins add milestones (name, project, due date); only finance sets weightage and amounts.
create table milestones (
  id text primary key,
  project_id text not null,
  name text not null,
  weightage numeric(14,2),
  status text not null,
  due_date date not null,
  completed_date date,
  payment_amount numeric(14,2),
  payment_status text not null,
  requested_by_id text,
  invoice jsonb,
  paid_date date,
  split jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status in ('pending', 'in-progress', 'completed')),
  check (payment_status in ('pending', 'ready', 'requested', 'invoiced', 'paid'))
);

-- A team member asking to join a project. The project manager accepts or declines it.
create table access_requests (
  id text primary key,
  project_id text not null,
  staff_id text not null,
  status text not null,
  created_at timestamptz default now(),
  decided_at timestamptz,
  updated_at timestamptz not null default now(),
  check (status in ('pending', 'accepted', 'declined'))
);

-- Documents filed under a project (drawings, contracts, photos). Created on project creation and from the Files page.
create table project_files (
  id text primary key,
  project_id text not null,
  name text not null,
  folder text not null,
  type text,
  size integer,
  uploaded_by text,
  date date,
  url text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (folder in ('Drawings', 'Reports', 'Estimates', 'Contracts', 'Site Photos', 'Correspondence', 'Specifications'))
);

-- Audit feed of notable events (task created, file uploaded, staff added). Written by the server.
create table activities (
  id text primary key,
  type text not null,
  user_id text,
  project_id text,
  task_id text,
  message text not null,
  timestamp timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Login accounts. role decides what the UI and API expose. staffId links an account to a Staff record.
create table users (
  id text primary key,
  email text not null unique,
  password_hash text not null,
  role text not null,
  staff_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (role in ('admin', 'finance', 'member'))
);

create table project_members (
  project_id text not null references projects(id) on delete cascade,
  staff_id text not null references staff(id) on delete cascade,
  primary key (project_id, staff_id)
);

alter table projects add foreign key (client_id) references clients(id) on delete restrict;
alter table projects add foreign key (manager_id) references staff(id) on delete restrict;
alter table projects add foreign key (created_by_id) references staff(id) on delete set null;
alter table projects add foreign key (current_stage) references project_stages(id) on delete set null;
alter table tasks add foreign key (project_id) references projects(id) on delete restrict;
alter table tasks add foreign key (assignee_id) references staff(id) on delete restrict;
alter table tasks add foreign key (reporter_id) references staff(id) on delete set null;
alter table tasks add foreign key (milestone_id) references milestones(id) on delete set null;
alter table task_comments add foreign key (task_id) references tasks(id) on delete restrict;
alter table task_comments add foreign key (author_id) references staff(id) on delete set null;
alter table task_attachments add foreign key (task_id) references tasks(id) on delete restrict;
alter table task_attachments add foreign key (added_by_id) references staff(id) on delete set null;
alter table time_logs add foreign key (staff_id) references staff(id) on delete restrict;
alter table time_logs add foreign key (project_id) references projects(id) on delete set null;
alter table time_logs add foreign key (task_id) references tasks(id) on delete set null;
alter table milestones add foreign key (project_id) references projects(id) on delete restrict;
alter table milestones add foreign key (requested_by_id) references staff(id) on delete set null;
alter table access_requests add foreign key (project_id) references projects(id) on delete restrict;
alter table access_requests add foreign key (staff_id) references staff(id) on delete restrict;
alter table project_files add foreign key (project_id) references projects(id) on delete restrict;
alter table project_files add foreign key (uploaded_by) references staff(id) on delete set null;
alter table activities add foreign key (user_id) references staff(id) on delete set null;
alter table activities add foreign key (project_id) references projects(id) on delete set null;
alter table activities add foreign key (task_id) references tasks(id) on delete set null;
alter table users add foreign key (staff_id) references staff(id) on delete set null;

create index on tasks (project_id);
create index on tasks (assignee_id);
create index on tasks (status);
create index on time_logs (task_id);
create index on time_logs (staff_id, date);
create index on task_comments (task_id, timestamp desc);
create index on project_files (project_id);
create index on milestones (project_id);
