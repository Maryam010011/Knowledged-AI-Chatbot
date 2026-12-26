-- ==============================================================================
-- Migration Script: Adapt Existing Supabase PostgreSQL Schema for NestJS + TypeORM
-- Run this once in your Supabase SQL Editor (keeps existing tables & pgvector!)
-- ==============================================================================

create extension if not exists vector;

-- 1. Standalone users table for NestJS JWT + bcrypt auth (replaces Supabase auth.users/profiles coupling)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  full_name text,
  role text not null default 'member' check (role in ('admin', 'member')),
  organization_id uuid references public.organizations(id) on delete set null,
  created_at timestamptz default now()
);

create index if not exists idx_users_email on public.users (email);
create index if not exists idx_users_org on public.users (organization_id);

-- 2. Activity Audit Trail table (required by FSWD rubric)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.users(id) on delete cascade not null,
  organization_id uuid references public.organizations(id) on delete cascade,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  summary text not null,
  created_at timestamptz default now()
);

create index if not exists idx_audit_logs_org on public.audit_logs (organization_id, created_at desc);
create index if not exists idx_audit_logs_actor on public.audit_logs (actor_id);

-- 3. Migrate foreign keys on existing tables from profiles(id) -> users(id) if they exist
do $$
begin
  if exists (select 1 from information_schema.table_constraints where constraint_name = 'invite_requests_reviewed_by_fkey') then
    alter table public.invite_requests drop constraint invite_requests_reviewed_by_fkey;
  end if;
  if exists (select 1 from information_schema.table_constraints where constraint_name = 'documents_uploaded_by_fkey') then
    alter table public.documents drop constraint documents_uploaded_by_fkey;
  end if;
  if exists (select 1 from information_schema.table_constraints where constraint_name = 'conversations_user_id_fkey') then
    alter table public.conversations drop constraint conversations_user_id_fkey;
  end if;
end $$;

alter table public.invite_requests
  add constraint invite_requests_reviewed_by_fkey
  foreign key (reviewed_by) references public.users(id) on delete set null;

alter table public.documents
  add constraint documents_uploaded_by_fkey
  foreign key (uploaded_by) references public.users(id) on delete set null;

alter table public.conversations
  add constraint conversations_user_id_fkey
  foreign key (user_id) references public.users(id) on delete cascade;
