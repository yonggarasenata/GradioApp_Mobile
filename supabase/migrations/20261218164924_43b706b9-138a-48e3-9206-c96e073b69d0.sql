create type public.app_role as enum ('admin', 'student');
create type public.content_status as enum ('draft', 'published', 'archived');
create type public.question_kind as enum ('multiple_choice', 'true_false');

create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end; $$;

-- ---------- accounts ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  grade int not null default 10,
  preferred_subject_ids uuid[] not null default '{}',
  notify_reminders boolean not null default true,
  notify_achievements boolean not null default true,
  theme text not null default 'system',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_grade_check check (grade in (10, 11, 12)),
  constraint profiles_theme_check check (theme in ('system', 'light', 'dark')),
  constraint profiles_name_len check (char_length(full_name) <= 120)
);
grant select on public.profiles to authenticated;
grant update (full_name, grade, notify_reminders, notify_achievements, theme) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());
create policy "Admins read all roles" on public.user_roles for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Users read own profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "Admins read all profiles" on public.profiles for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Users update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------- content ----------
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  category text not null default 'General',
  thumbnail_url text,
  status public.content_status not null default 'draft',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.subjects to anon;
grant select, insert, update, delete on public.subjects to authenticated;
grant all on public.subjects to service_role;
alter table public.subjects enable row level security;
create trigger subjects_updated before update on public.subjects for each row execute function public.set_updated_at();

create table public.levels (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  level_no int not null,
  title text not null,
  description text not null default '',
  status public.content_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subject_id, level_no),
  constraint levels_no_check check (level_no between 1 and 4)
);
grant select, insert, update, delete on public.levels to authenticated;
grant all on public.levels to service_role;
alter table public.levels enable row level security;
create trigger levels_updated before update on public.levels for each row execute function public.set_updated_at();

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  level_id uuid references public.levels(id) on delete cascade,
  title text not null,
  description text not null default '',
  is_bonus boolean not null default false,
  required_points int not null default 0,
  status public.content_status not null default 'draft',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint modules_level_or_bonus check ((is_bonus and level_id is null) or (not is_bonus and level_id is not null)),
  constraint modules_points_check check (required_points >= 0)
);
create index modules_subject_idx on public.modules (subject_id);
create index modules_level_idx on public.modules (level_id);
grant select, insert, update, delete on public.modules to authenticated;
grant all on public.modules to service_role;
alter table public.modules enable row level security;
create trigger modules_updated before update on public.modules for each row execute function public.set_updated_at();

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  title text not null,
  description text not null default '',
  video_url text not null default '',
  thumbnail_url text,
  duration_minutes int not null default 10,
  objectives text[] not null default '{}',
  materials jsonb not null default '[]'::jsonb,
  is_required boolean not null default true,
  points_reward int not null default 5,
  status public.content_status not null default 'draft',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lessons_points_check check (points_reward >= 0),
  constraint lessons_duration_check check (duration_minutes >= 0)
);
create index lessons_module_idx on public.lessons (module_id);
grant select, insert, update, delete on public.lessons to authenticated;
grant all on public.lessons to service_role;
alter table public.lessons enable row level security;
create trigger lessons_updated before update on public.lessons for each row execute function public.set_updated_at();

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null unique references public.lessons(id) on delete cascade,
  title text not null default 'Lesson quiz',
  pass_score int not null default 60,
  points_reward int not null default 20,
  status public.content_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quizzes_pass_check check (pass_score between 0 and 100),
  constraint quizzes_points_check check (points_reward >= 0)
);
grant select, insert, update, delete on public.quizzes to authenticated;
grant all on public.quizzes to service_role;
alter table public.quizzes enable row level security;
create trigger quizzes_updated before update on public.quizzes for each row execute function public.set_updated_at();

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  level_id uuid not null unique references public.levels(id) on delete cascade,
  title text not null default 'Final Examination',
  description text not null default '',
  pass_score int not null default 70,
  points_reward int not null default 100,
  require_lessons boolean not null default true,
  require_quizzes boolean not null default true,
  status public.content_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exams_pass_check check (pass_score between 0 and 100),
  constraint exams_points_check check (points_reward >= 0)
);
grant select, insert, update, delete on public.exams to authenticated;
grant all on public.exams to service_role;
alter table public.exams enable row level security;
create trigger exams_updated before update on public.exams for each row execute function public.set_updated_at();

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid references public.quizzes(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete cascade,
  kind public.question_kind not null default 'multiple_choice',
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  constraint questions_one_parent check (((quiz_id is not null)::int + (exam_id is not null)::int) = 1)
);
create index questions_quiz_idx on public.questions (quiz_id);
create index questions_exam_idx on public.questions (exam_id);
grant select, insert, update, delete on public.questions to authenticated;
grant all on public.questions to service_role;
alter table public.questions enable row level security;

create table public.question_keys (
  question_id uuid primary key references public.questions(id) on delete cascade,
  correct_option_id text not null,
  explanation text not null default ''
);
grant select, insert, update, delete on public.question_keys to authenticated;
grant all on public.question_keys to service_role;
alter table public.question_keys enable row level security;

-- ---------- student records ----------
create table public.enrollments (
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  current_level_no int not null default 1,
  points int not null default 0,
  enrolled_at timestamptz not null default now(),
  primary key (user_id, subject_id),
  constraint enrollments_level_check check (current_level_no between 1 and 4)
);
create index enrollments_subject_points_idx on public.enrollments (subject_id, points desc);
grant select on public.enrollments to authenticated;
grant all on public.enrollments to service_role;
alter table public.enrollments enable row level security;

create table public.lesson_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index lesson_progress_lesson_idx on public.lesson_progress (lesson_id);
grant select on public.lesson_progress to authenticated;
grant all on public.lesson_progress to service_role;
alter table public.lesson_progress enable row level security;

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  score int not null,
  correct_count int not null,
  total_count int not null,
  passed boolean not null,
  points_awarded int not null default 0,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index quiz_attempts_user_quiz_idx on public.quiz_attempts (user_id, quiz_id);
create index quiz_attempts_quiz_idx on public.quiz_attempts (quiz_id);
grant select on public.quiz_attempts to authenticated;
grant all on public.quiz_attempts to service_role;
alter table public.quiz_attempts enable row level security;

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  score int not null,
  correct_count int not null,
  total_count int not null,
  passed boolean not null,
  points_awarded int not null default 0,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index exam_attempts_user_exam_idx on public.exam_attempts (user_id, exam_id);
create index exam_attempts_exam_idx on public.exam_attempts (exam_id);
grant select on public.exam_attempts to authenticated;
grant all on public.exam_attempts to service_role;
alter table public.exam_attempts enable row level security;

create table public.point_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  source text not null,
  ref_id uuid,
  points int not null,
  created_at timestamptz not null default now()
);
create index point_events_user_idx on public.point_events (user_id, created_at desc);
create index point_events_subject_idx on public.point_events (subject_id);
grant select on public.point_events to authenticated;
grant all on public.point_events to service_role;
alter table public.point_events enable row level security;

create table public.study_sessions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  seconds int not null default 0,
  primary key (user_id, day)
);
grant select on public.study_sessions to authenticated;
grant all on public.study_sessions to service_role;
alter table public.study_sessions enable row level security;

-- ---------- access helpers ----------
create or replace function public.module_visible(_module uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.modules m
    join public.subjects s on s.id = m.subject_id
    left join public.levels lv on lv.id = m.level_id
    where m.id = _module and m.status = 'published' and s.status = 'published'
      and (m.level_id is null or lv.status = 'published'))
$$;

create or replace function public.can_access_module(_uid uuid, _module uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.modules m
    join public.enrollments e on e.subject_id = m.subject_id and e.user_id = _uid
    left join public.levels lv on lv.id = m.level_id
    where m.id = _module
      and ((m.is_bonus and e.points >= m.required_points)
        or (not m.is_bonus and lv.level_no <= e.current_level_no)))
$$;

create or replace function public.exam_eligible(_uid uuid, _exam uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.exams x
    join public.levels lv on lv.id = x.level_id
    join public.subjects s on s.id = lv.subject_id
    join public.enrollments e on e.subject_id = lv.subject_id and e.user_id = _uid
    where x.id = _exam and x.status = 'published' and lv.status = 'published' and s.status = 'published'
      and lv.level_no <= e.current_level_no
      and (not x.require_lessons or not exists (
        select 1 from public.lessons l join public.modules m on m.id = l.module_id
        where m.level_id = lv.id and not m.is_bonus and m.status = 'published'
          and l.status = 'published' and l.is_required
          and not exists (select 1 from public.lesson_progress p where p.user_id = _uid and p.lesson_id = l.id)))
      and (not x.require_quizzes or not exists (
        select 1 from public.quizzes q join public.lessons l on l.id = q.lesson_id
        join public.modules m on m.id = l.module_id
        where m.level_id = lv.id and not m.is_bonus and m.status = 'published'
          and l.status = 'published' and l.is_required and q.status = 'published'
          and not exists (select 1 from public.quiz_attempts a where a.user_id = _uid and a.quiz_id = q.id and a.passed))))
$$;

-- ---------- policies ----------
create policy "Anyone reads published subjects" on public.subjects for select to anon, authenticated using (status = 'published');
create policy "Admins manage subjects" on public.subjects for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create policy "Students read published levels" on public.levels for select to authenticated
  using (status = 'published' and exists (select 1 from public.subjects s where s.id = subject_id and s.status = 'published'));
create policy "Admins manage levels" on public.levels for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create policy "Students read published modules" on public.modules for select to authenticated using (public.module_visible(id));
create policy "Admins manage modules" on public.modules for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create policy "Students read unlocked lessons" on public.lessons for select to authenticated
  using (status = 'published' and public.module_visible(module_id) and public.can_access_module(auth.uid(), module_id));
create policy "Admins manage lessons" on public.lessons for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create policy "Students read quizzes of unlocked lessons" on public.quizzes for select to authenticated
  using (status = 'published' and exists (select 1 from public.lessons l where l.id = lesson_id));
create policy "Admins manage quizzes" on public.quizzes for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create policy "Students read published exams" on public.exams for select to authenticated
  using (status = 'published' and exists (select 1 from public.levels lv where lv.id = level_id));
create policy "Admins manage exams" on public.exams for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create policy "Students read questions they may answer" on public.questions for select to authenticated
  using ((quiz_id is not null and exists (select 1 from public.quizzes q where q.id = quiz_id))
      or (exam_id is not null and public.exam_eligible(auth.uid(), exam_id)));
create policy "Admins manage questions" on public.questions for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create policy "Admins manage answer keys" on public.question_keys for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create policy "Students read own enrollments" on public.enrollments for select to authenticated using (user_id = auth.uid());
create policy "Admins read enrollments" on public.enrollments for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Students read own lesson progress" on public.lesson_progress for select to authenticated using (user_id = auth.uid());
create policy "Admins read lesson progress" on public.lesson_progress for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Students read own quiz attempts" on public.quiz_attempts for select to authenticated using (user_id = auth.uid());
create policy "Admins read quiz attempts" on public.quiz_attempts for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Students read own exam attempts" on public.exam_attempts for select to authenticated using (user_id = auth.uid());
create policy "Admins read exam attempts" on public.exam_attempts for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Students read own point events" on public.point_events for select to authenticated using (user_id = auth.uid());
create policy "Students read own study time" on public.study_sessions for select to authenticated using (user_id = auth.uid());

do $$
begin
  if exists (select 1 from pg_policies where roles && array['public', 'anon']::name[] and concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') then
    raise exception 'a policy that calls has_role still applies to anon';
  end if;
end $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.module_visible(uuid) from public, anon;
grant execute on function public.module_visible(uuid) to authenticated, service_role;
revoke execute on function public.can_access_module(uuid, uuid) from public, anon;
grant execute on function public.can_access_module(uuid, uuid) to authenticated, service_role;
revoke execute on function public.exam_eligible(uuid, uuid) from public, anon;
grant execute on function public.exam_eligible(uuid, uuid) to authenticated, service_role;

-- ---------- new subject gets its four levels and examinations ----------
create or replace function public.create_subject_levels() returns trigger
language plpgsql security definer set search_path = public as $$
declare _titles text[] := array['Grade 10', 'Grade 11', 'Grade 12', 'Introduction to University']; _i int; _lid uuid;
begin
  for _i in 1..4 loop
    insert into public.levels (subject_id, level_no, title, description)
    values (new.id, _i, _titles[_i], new.name || ' for ' || _titles[_i] || '.') returning id into _lid;
    insert into public.exams (level_id, title, description)
    values (_lid, _titles[_i] || ' Final Examination', 'Pass this examination to complete ' || _titles[_i] || '.');
  end loop;
  return new;
end; $$;
revoke execute on function public.create_subject_levels() from public, anon, authenticated;
create trigger subjects_create_levels after insert on public.subjects for each row execute function public.create_subject_levels();

-- ---------- sign-up: profile, role, enrollments ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare _grade int := 10; _name text;
begin
  _name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, 'Student'), '@', 1));
  begin
    _grade := (new.raw_user_meta_data ->> 'grade')::int;
  exception when others then _grade := 10;
  end;
  if _grade is null or _grade not in (10, 11, 12) then _grade := 10; end if;

  insert into public.profiles (id, full_name, grade) values (new.id, left(_name, 120), _grade) on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'student') on conflict do nothing;
  if new.email_confirmed_at is not null and lower(new.email) = 'yonggara.uni@gmail.com' then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;

  begin
    insert into public.enrollments (user_id, subject_id, current_level_no)
    select new.id, s.id, _grade - 9
    from public.subjects s
    where s.status = 'published'
      and s.id::text in (select jsonb_array_elements_text(new.raw_user_meta_data -> 'subject_ids'))
    order by s.sort_order
    limit 3
    on conflict do nothing;
    update public.profiles set preferred_subject_ids = array(select subject_id from public.enrollments where user_id = new.id) where id = new.id;
  exception when others then null;
  end;
  return new;
end; $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.handle_user_confirmed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and lower(new.email) = 'yonggara.uni@gmail.com' then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end; $$;
revoke execute on function public.handle_user_confirmed() from public, anon, authenticated;
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users for each row execute function public.handle_user_confirmed();

-- ---------- learning actions ----------
create or replace function public.award_points(_uid uuid, _subject uuid, _source text, _ref uuid, _points int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if _points is null or _points <= 0 then return; end if;
  insert into public.point_events (user_id, subject_id, source, ref_id, points) values (_uid, _subject, _source, _ref, _points);
  update public.enrollments set points = points + _points where user_id = _uid and subject_id = _subject;
end; $$;
revoke execute on function public.award_points(uuid, uuid, text, uuid, int) from public, anon, authenticated;

create or replace function public.mark_lesson_done(_uid uuid, _lesson uuid) returns int
language plpgsql security definer set search_path = public as $$
declare _pts int; _subject uuid; _new int;
begin
  insert into public.lesson_progress (user_id, lesson_id) values (_uid, _lesson) on conflict do nothing;
  get diagnostics _new = row_count;
  if _new = 0 then return 0; end if;
  select l.points_reward, m.subject_id into _pts, _subject
  from public.lessons l join public.modules m on m.id = l.module_id where l.id = _lesson;
  perform public.award_points(_uid, _subject, 'lesson', _lesson, _pts);
  return coalesce(_pts, 0);
end; $$;
revoke execute on function public.mark_lesson_done(uuid, uuid) from public, anon, authenticated;

create or replace function public.enroll_subject(_subject_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _grade int;
begin
  if _uid is null then raise exception 'Please sign in first'; end if;
  if not exists (select 1 from public.subjects where id = _subject_id and status = 'published') then
    raise exception 'This subject is not available';
  end if;
  select grade into _grade from public.profiles where id = _uid;
  insert into public.enrollments (user_id, subject_id, current_level_no)
  values (_uid, _subject_id, coalesce(_grade, 10) - 9) on conflict do nothing;
end; $$;

create or replace function public.complete_lesson(_lesson_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _module uuid; _pts int;
begin
  if _uid is null then raise exception 'Please sign in first'; end if;
  select l.module_id into _module from public.lessons l
  where l.id = _lesson_id and l.status = 'published' and public.module_visible(l.module_id);
  if _module is null then raise exception 'This lesson is not available'; end if;
  if not public.can_access_module(_uid, _module) then raise exception 'This lesson is locked'; end if;
  _pts := public.mark_lesson_done(_uid, _lesson_id);
  return jsonb_build_object('points_awarded', _pts);
end; $$;

create or replace function public.submit_quiz(_quiz_id uuid, _answers jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid(); _lesson uuid; _module uuid; _subject uuid; _pass int; _reward int;
  _total int; _correct int; _results jsonb; _score int; _passed boolean; _already boolean; _pts int := 0; _lesson_pts int := 0;
begin
  if _uid is null then raise exception 'Please sign in first'; end if;
  select l.id, l.module_id, m.subject_id, q.pass_score, q.points_reward
    into _lesson, _module, _subject, _pass, _reward
  from public.quizzes q join public.lessons l on l.id = q.lesson_id join public.modules m on m.id = l.module_id
  where q.id = _quiz_id and q.status = 'published' and l.status = 'published' and public.module_visible(m.id);
  if _lesson is null then raise exception 'This quiz is not available'; end if;
  if not public.can_access_module(_uid, _module) then raise exception 'This lesson is locked'; end if;

  select count(*)::int,
         (count(*) filter (where coalesce(_answers ->> qu.id::text, '') = k.correct_option_id))::int,
         jsonb_agg(jsonb_build_object(
           'question_id', qu.id, 'selected', _answers ->> qu.id::text, 'correct_option_id', k.correct_option_id,
           'is_correct', coalesce(_answers ->> qu.id::text, '') = k.correct_option_id, 'explanation', k.explanation)
           order by qu.sort_order, qu.created_at)
    into _total, _correct, _results
  from public.questions qu join public.question_keys k on k.question_id = qu.id
  where qu.quiz_id = _quiz_id;
  if coalesce(_total, 0) = 0 then raise exception 'This quiz has no questions yet'; end if;

  _score := round(100.0 * _correct / _total);
  _passed := _score >= _pass;
  _already := exists (select 1 from public.quiz_attempts a where a.user_id = _uid and a.quiz_id = _quiz_id and a.passed);
  if _passed and not _already then _pts := _reward; end if;

  insert into public.quiz_attempts (user_id, quiz_id, score, correct_count, total_count, passed, points_awarded, answers)
  values (_uid, _quiz_id, _score, _correct, _total, _passed, _pts, coalesce(_answers, '{}'::jsonb));
  if _passed then _lesson_pts := public.mark_lesson_done(_uid, _lesson); end if;
  perform public.award_points(_uid, _subject, 'quiz', _quiz_id, _pts);

  return jsonb_build_object('score', _score, 'passed', _passed, 'pass_score', _pass, 'correct_count', _correct,
    'total_count', _total, 'points_awarded', _pts + _lesson_pts, 'results', _results);
end; $$;

create or replace function public.submit_exam(_exam_id uuid, _answers jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid(); _subject uuid; _level_no int; _pass int; _reward int;
  _total int; _correct int; _results jsonb; _score int; _passed boolean; _already boolean; _pts int := 0;
begin
  if _uid is null then raise exception 'Please sign in first'; end if;
  select lv.subject_id, lv.level_no, x.pass_score, x.points_reward into _subject, _level_no, _pass, _reward
  from public.exams x join public.levels lv on lv.id = x.level_id where x.id = _exam_id and x.status = 'published';
  if _subject is null then raise exception 'This examination is not available'; end if;
  if not public.exam_eligible(_uid, _exam_id) then
    raise exception 'Complete every required lesson and quiz of this level before the final examination';
  end if;

  select count(*)::int,
         (count(*) filter (where coalesce(_answers ->> qu.id::text, '') = k.correct_option_id))::int,
         jsonb_agg(jsonb_build_object(
           'question_id', qu.id, 'selected', _answers ->> qu.id::text, 'correct_option_id', k.correct_option_id,
           'is_correct', coalesce(_answers ->> qu.id::text, '') = k.correct_option_id, 'explanation', k.explanation)
           order by qu.sort_order, qu.created_at)
    into _total, _correct, _results
  from public.questions qu join public.question_keys k on k.question_id = qu.id
  where qu.exam_id = _exam_id;
  if coalesce(_total, 0) = 0 then raise exception 'This examination has no questions yet'; end if;

  _score := round(100.0 * _correct / _total);
  _passed := _score >= _pass;
  _already := exists (select 1 from public.exam_attempts a where a.user_id = _uid and a.exam_id = _exam_id and a.passed);
  if _passed and not _already then _pts := _reward; end if;

  insert into public.exam_attempts (user_id, exam_id, score, correct_count, total_count, passed, points_awarded, answers)
  values (_uid, _exam_id, _score, _correct, _total, _passed, _pts, coalesce(_answers, '{}'::jsonb));
  if _passed then
    update public.enrollments set current_level_no = least(4, greatest(current_level_no, _level_no + 1))
    where user_id = _uid and subject_id = _subject;
  end if;
  perform public.award_points(_uid, _subject, 'exam', _exam_id, _pts);

  return jsonb_build_object('score', _score, 'passed', _passed, 'pass_score', _pass, 'correct_count', _correct,
    'total_count', _total, 'points_awarded', _pts, 'level_no', _level_no, 'results', _results);
end; $$;

create or replace function public.log_study_time(_seconds int, _day date default current_date) returns void
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid();
begin
  if _uid is null or _seconds is null or _seconds <= 0 then return; end if;
  if abs(_day - current_date) > 1 then _day := current_date; end if;
  insert into public.study_sessions (user_id, day, seconds) values (_uid, _day, least(_seconds, 900))
  on conflict (user_id, day) do update set seconds = least(86400, public.study_sessions.seconds + least(excluded.seconds, 900));
end; $$;

create or replace function public.my_progress()
returns table (subject_id uuid, level_id uuid, level_no int, lessons_total int, lessons_done int, quizzes_total int,
               quizzes_passed int, exam_id uuid, exam_passed boolean, exam_eligible boolean, exam_best int)
language sql stable security definer set search_path = public as $$
  select e.subject_id, lv.id, lv.level_no,
    (select count(*)::int from public.lessons l join public.modules m on m.id = l.module_id
      where m.level_id = lv.id and not m.is_bonus and m.status = 'published' and l.status = 'published' and l.is_required),
    (select count(*)::int from public.lessons l join public.modules m on m.id = l.module_id
      where m.level_id = lv.id and not m.is_bonus and m.status = 'published' and l.status = 'published' and l.is_required
        and exists (select 1 from public.lesson_progress p where p.user_id = e.user_id and p.lesson_id = l.id)),
    (select count(*)::int from public.quizzes q join public.lessons l on l.id = q.lesson_id join public.modules m on m.id = l.module_id
      where m.level_id = lv.id and not m.is_bonus and m.status = 'published' and l.status = 'published' and l.is_required and q.status = 'published'),
    (select count(*)::int from public.quizzes q join public.lessons l on l.id = q.lesson_id join public.modules m on m.id = l.module_id
      where m.level_id = lv.id and not m.is_bonus and m.status = 'published' and l.status = 'published' and l.is_required and q.status = 'published'
        and exists (select 1 from public.quiz_attempts a where a.user_id = e.user_id and a.quiz_id = q.id and a.passed)),
    x.id,
    coalesce((select bool_or(a.passed) from public.exam_attempts a where a.user_id = e.user_id and a.exam_id = x.id), false),
    case when x.id is null then false else public.exam_eligible(e.user_id, x.id) end,
    (select max(a.score) from public.exam_attempts a where a.user_id = e.user_id and a.exam_id = x.id)
  from public.enrollments e
  join public.subjects s on s.id = e.subject_id and s.status = 'published'
  join public.levels lv on lv.subject_id = e.subject_id and lv.status = 'published'
  left join public.exams x on x.level_id = lv.id and x.status = 'published'
  where e.user_id = auth.uid()
  order by e.subject_id, lv.level_no
$$;

create or replace function public.subject_leaderboard(_subject_id uuid, _limit int default 20)
returns table (rank bigint, full_name text, points int, is_me boolean)
language sql stable security definer set search_path = public as $$
  select r.rnk, r.full_name, r.points, r.user_id = auth.uid()
  from (select e.user_id, p.full_name, e.points, rank() over (order by e.points desc) as rnk
        from public.enrollments e join public.profiles p on p.id = e.user_id
        where e.subject_id = _subject_id) r
  where auth.uid() is not null and (r.rnk <= least(greatest(_limit, 1), 100) or r.user_id = auth.uid())
  order by r.rnk, r.full_name
$$;

create or replace function public.my_ranks()
returns table (subject_id uuid, rank bigint, total bigint)
language sql stable security definer set search_path = public as $$
  select r.subject_id, r.rnk, r.total
  from (select e.subject_id, e.user_id,
               rank() over (partition by e.subject_id order by e.points desc) as rnk,
               count(*) over (partition by e.subject_id) as total
        from public.enrollments e) r
  where r.user_id = auth.uid()
$$;

revoke execute on function public.enroll_subject(uuid) from public, anon;
revoke execute on function public.complete_lesson(uuid) from public, anon;
revoke execute on function public.submit_quiz(uuid, jsonb) from public, anon;
revoke execute on function public.submit_exam(uuid, jsonb) from public, anon;
revoke execute on function public.log_study_time(int, date) from public, anon;
revoke execute on function public.my_progress() from public, anon;
revoke execute on function public.subject_leaderboard(uuid, int) from public, anon;
revoke execute on function public.my_ranks() from public, anon;
grant execute on function public.enroll_subject(uuid), public.complete_lesson(uuid), public.submit_quiz(uuid, jsonb),
  public.submit_exam(uuid, jsonb), public.log_study_time(int, date), public.my_progress(),
  public.subject_leaderboard(uuid, int), public.my_ranks() to authenticated, service_role;

-- ---------- sample content ----------
do $seed$
declare
  doc jsonb := $json$[
{"n":"Mathematics","c":"Mathematics","r":"https://openstax.org/subjects/math","d":"Build the algebra, trigonometry and calculus skills that university entrance tests expect.","L":[
 [["Linear Algebra",[["Solving Linear Equations","Adding the same number to both sides of an equation keeps it balanced.","Multiplying only one side of an equation by 2 keeps it balanced."],["Systems of Two Equations","A system of two linear equations has no solution when the lines are parallel and distinct.","Two distinct parallel lines intersect at exactly one point."]]],
  ["Trigonometry",[["Sine, Cosine and Tangent","In a right triangle, sine is the opposite side divided by the hypotenuse.","In a right triangle, cosine is the opposite side divided by the adjacent side."],["The Pythagorean Theorem","In a right triangle with legs 3 and 4, the hypotenuse is 5.","The Pythagorean theorem applies to every triangle, not only right triangles."]]],
  ["Functions",[["What Is a Function?","A function assigns exactly one output to each input.","A function may assign two different outputs to the same input."],["Graphs of Linear Functions","The graph of y = 2x + 1 has a slope of 2.","The graph of y = 2x + 1 crosses the y-axis at 2."]]],
  ["Quadratic Equations",[["Factoring Quadratics","x² − 5x + 6 factors as (x − 2)(x − 3).","x² − 5x + 6 factors as (x + 2)(x + 3)."],["The Quadratic Formula","A quadratic with a negative discriminant has no real roots.","A quadratic with a positive discriminant has exactly one real root."]]]],
 [["Sequences and Series",[["Arithmetic Sequences","In an arithmetic sequence the difference between consecutive terms is constant.","In an arithmetic sequence the ratio between consecutive terms is constant."],["Geometric Sequences","The sequence 2, 6, 18, 54 has a common ratio of 3.","The sequence 2, 6, 18, 54 has a common difference of 4."]]],
  ["Exponentials and Logarithms",[["Exponential Growth","An exponential function grows by a constant factor over equal intervals.","An exponential function grows by a constant amount over equal intervals."],["Logarithm Rules","log(ab) equals log a + log b.","log(a + b) equals log a × log b."]]]],
 [["Differential Calculus",[["Limits","The limit of 1/x as x grows without bound is 0.","The limit of 1/x as x grows without bound is 1."],["Derivatives","The derivative of x² is 2x.","The derivative of x² is x."]]],
  ["Integral Calculus",[["Antiderivatives","An antiderivative of 2x is x².","An antiderivative of 2x is 2."],["Area Under a Curve","A definite integral can represent the area under a curve.","A definite integral always gives a negative number."]]]],
 [["Mathematical Reasoning",[["Proof by Contradiction","A proof by contradiction assumes the statement is false and derives an impossibility.","A proof by contradiction checks a few examples and stops."],["Sets and Logic","The intersection of two sets contains the elements they share.","The union of two sets contains only the elements they share."]]],
  ["Matrices",[["Matrix Operations","Two matrices can be added only when they have the same dimensions.","Matrix multiplication is always commutative."],["Determinants","A 2×2 matrix with determinant 0 has no inverse.","Every square matrix has an inverse."]]]]]},
{"n":"Physics","c":"Science","r":"https://openstax.org/subjects/science","d":"Understand motion, energy, electricity and the ideas behind modern physics.","L":[
 [["Motion",[["Speed and Velocity","Velocity includes both speed and direction.","Speed and velocity always have the same value."],["Acceleration","Acceleration is the rate of change of velocity.","An object moving at constant velocity is accelerating."]]],
  ["Forces",[["Newton's First Law","An object stays at rest or in uniform motion unless a net force acts on it.","A moving object always needs a force to keep moving at constant velocity."],["Newton's Second Law","Net force equals mass times acceleration.","Net force equals mass divided by acceleration."]]]],
 [["Energy",[["Kinetic and Potential Energy","Kinetic energy depends on the square of the speed.","Kinetic energy is independent of mass."],["Conservation of Energy","In a closed system the total energy stays constant.","Energy is destroyed when an object stops moving."]]],
  ["Waves",[["Wave Properties","Wave speed equals frequency times wavelength.","Wave speed equals frequency divided by wavelength."],["Sound","Sound needs a medium to travel.","Sound travels fastest in a vacuum."]]]],
 [["Electricity",[["Ohm's Law","Voltage equals current times resistance.","Voltage equals current divided by resistance."],["Series and Parallel Circuits","Components in series carry the same current.","Components in parallel always carry the same current."]]],
  ["Magnetism",[["Magnetic Fields","A current-carrying wire produces a magnetic field.","Magnetic field lines begin and end on isolated magnetic poles."],["Electromagnetic Induction","A changing magnetic flux induces a voltage in a coil.","A constant magnetic flux induces a steady current in a coil."]]]],
 [["Modern Physics",[["Photons","The energy of a photon is proportional to its frequency.","The energy of a photon is proportional to its wavelength."],["Special Relativity","The speed of light in a vacuum is the same for all inertial observers.","The speed of light in a vacuum depends on the speed of its source."]]],
  ["Thermodynamics",[["Heat and Temperature","Heat flows spontaneously from hotter objects to colder ones.","Heat and temperature are the same physical quantity."],["The Laws of Thermodynamics","The entropy of an isolated system never decreases.","A heat engine can convert all of its heat into work."]]]]]},
{"n":"Chemistry","c":"Science","r":"https://openstax.org/subjects/science","d":"From atoms and bonding to reactions, equilibrium and organic chemistry.","L":[
 [["Atomic Structure",[["Protons, Neutrons and Electrons","The atomic number equals the number of protons.","The atomic number equals the number of neutrons."],["The Periodic Table","Elements in the same group have similar chemical properties.","Elements in the same period have the same number of valence electrons."]]],
  ["Chemical Bonding",[["Ionic Bonds","Ionic bonds form when electrons are transferred between atoms.","Ionic bonds form when atoms share electrons equally."],["Covalent Bonds","A water molecule contains covalent bonds.","Sodium chloride is held together by covalent bonds."]]]],
 [["Stoichiometry",[["The Mole","One mole contains about 6.02 × 10²³ particles.","One mole of any substance has a mass of exactly 1 gram."],["Balancing Equations","A balanced equation has the same number of each atom on both sides.","Balancing an equation changes the subscripts in the formulas."]]],
  ["Acids and Bases",[["The pH Scale","A solution with pH 3 is acidic.","A solution with pH 10 is acidic."],["Neutralization","An acid and a base react to form a salt and water.","An acid and a base react to form only hydrogen gas."]]]],
 [["Reaction Rates",[["Factors Affecting Rate","Raising the temperature usually increases the reaction rate.","A catalyst is used up during a reaction."],["Chemical Equilibrium","At equilibrium the forward and reverse rates are equal.","At equilibrium all reactions have stopped."]]],
  ["Organic Chemistry",[["Hydrocarbons","Alkanes contain only single bonds between carbon atoms.","Alkenes contain only single bonds between carbon atoms."],["Functional Groups","Alcohols contain a hydroxyl group.","Carboxylic acids contain only carbon and hydrogen."]]]],
 [["Thermochemistry",[["Enthalpy","An exothermic reaction releases heat to its surroundings.","An endothermic reaction releases heat to its surroundings."],["Hess's Law","The total enthalpy change is independent of the route taken.","The enthalpy change depends on the number of steps in the route."]]],
  ["Electrochemistry",[["Redox Reactions","Oxidation is the loss of electrons.","Reduction is the loss of electrons."],["Electrochemical Cells","In a galvanic cell oxidation occurs at the anode.","In a galvanic cell oxidation occurs at the cathode."]]]]]},
{"n":"Biology","c":"Science","r":"https://openstax.org/subjects/science","d":"Explore cells, genetics, the human body, evolution and ecosystems.","L":[
 [["Cells",[["Cell Structure","The nucleus contains most of a cell's DNA.","Ribosomes contain most of a cell's DNA."],["Cell Membranes","Osmosis is the movement of water across a partially permeable membrane.","Diffusion requires energy from the cell."]]],
  ["Life Processes",[["Photosynthesis","Photosynthesis uses carbon dioxide and water to make glucose.","Photosynthesis releases carbon dioxide as its main product."],["Cellular Respiration","Aerobic respiration requires oxygen.","Aerobic respiration takes place in the cell wall."]]]],
 [["Genetics",[["DNA and Genes","DNA is made of nucleotides.","DNA is made of amino acids."],["Inheritance","A recessive allele is expressed only when two copies are present.","A dominant allele is expressed only when two copies are present."]]],
  ["Human Body",[["The Circulatory System","Arteries carry blood away from the heart.","Veins carry blood away from the heart."],["The Nervous System","Neurons transmit electrical impulses.","Hormones travel along neurons as electrical impulses."]]]],
 [["Evolution",[["Natural Selection","Natural selection acts on variation within a population.","Individuals evolve new traits during their lifetime because they need them."],["Evidence for Evolution","Fossils provide evidence of how species have changed over time.","All species alive today have existed unchanged since life began."]]],
  ["Ecology",[["Ecosystems","Producers form the base of a food chain.","Decomposers form the base of a food chain."],["Energy Flow","Only a small share of energy passes from one trophic level to the next.","All energy passes from one trophic level to the next."]]]],
 [["Molecular Biology",[["Transcription and Translation","Transcription produces messenger RNA from DNA.","Translation produces DNA from protein."],["Enzymes","Enzymes lower the activation energy of a reaction.","Enzymes are consumed by the reactions they catalyse."]]],
  ["Research Skills",[["Experimental Design","A control group helps isolate the effect of the independent variable.","A good experiment changes several variables at once."],["Reading Scientific Papers","The abstract summarises the main findings of a paper.","The methods section presents the conclusions of a paper."]]]]]},
{"n":"English","c":"Languages","r":"https://openstax.org/subjects/humanities","d":"Sharpen reading, grammar, writing and argument skills for exams and university study.","L":[
 [["Reading",[["Finding the Main Idea","The main idea is the central point the author wants to make.","The main idea is always the first sentence of a text."],["Making Inferences","An inference is a conclusion based on evidence and reasoning.","An inference is a fact stated directly in the text."]]],
  ["Grammar",[["Subject–Verb Agreement","A singular subject takes a singular verb.","A singular subject takes a plural verb."],["Verb Tenses","The past perfect describes an action completed before another past action.","The present simple describes an action completed before another past action."]]]],
 [["Writing",[["Thesis Statements","A thesis statement presents the main argument of an essay.","A thesis statement lists every source used in an essay."],["Paragraph Structure","A topic sentence introduces the main point of a paragraph.","A topic sentence must always be the last sentence of a paragraph."]]],
  ["Literature",[["Theme and Tone","Tone is the author's attitude toward the subject.","Theme is the time and place where a story happens."],["Figurative Language","A metaphor compares two things without using like or as.","A simile compares two things without using like or as."]]]],
 [["Argument",[["Building an Argument","A strong argument supports claims with evidence.","A strong argument avoids mentioning opposing views."],["Logical Fallacies","An ad hominem attacks the person instead of the argument.","A straw man accurately restates the opposing argument."]]],
  ["Exam Reading",[["Skimming and Scanning","Scanning means searching a text for specific information.","Skimming means reading every word carefully."],["Vocabulary in Context","Context clues help determine the meaning of an unfamiliar word.","A word always has the same meaning in every context."]]]],
 [["Academic Writing",[["Citing Sources","Citing sources gives credit to the original authors.","Paraphrased ideas do not need a citation."],["Academic Style","Academic writing favours precise and formal language.","Academic writing relies on slang to engage readers."]]],
  ["Presentations",[["Structuring a Talk","A clear talk has an introduction, a body and a conclusion.","A clear talk reads every slide word for word."],["Critical Discussion","Evaluating a source includes checking the author's credibility.","A source is reliable simply because it is published online."]]]]]},
{"n":"Economics","c":"Social Sciences","r":"https://openstax.org/subjects/business","d":"Learn how people, firms and governments make choices, from markets to national policy.","L":[
 [["Economic Basics",[["Scarcity and Choice","Scarcity means resources are limited relative to wants.","Scarcity affects only poor countries."],["Opportunity Cost","Opportunity cost is the value of the next best alternative given up.","Opportunity cost is the total money spent on a purchase."]]],
  ["Markets",[["Demand","When price rises, quantity demanded usually falls.","When price rises, quantity demanded usually rises."],["Supply","When price rises, quantity supplied usually rises.","When price rises, quantity supplied usually falls."]]]],
 [["Market Equilibrium",[["Equilibrium Price","At equilibrium, quantity demanded equals quantity supplied.","At equilibrium, quantity demanded exceeds quantity supplied."],["Elasticity","Demand is elastic when quantity responds strongly to price changes.","Demand is elastic when quantity does not respond to price changes."]]],
  ["Firms",[["Costs of Production","Fixed costs do not change with the level of output.","Variable costs do not change with the level of output."],["Competition","In perfect competition firms are price takers.","A monopoly has many competing sellers."]]]],
 [["Macroeconomics",[["Gross Domestic Product","GDP measures the value of final goods and services produced in a country.","GDP measures the total wealth owned by a country's citizens."],["Inflation","Inflation is a sustained rise in the general price level.","Inflation increases the purchasing power of money."]]],
  ["Economic Policy",[["Fiscal Policy","Fiscal policy uses government spending and taxation.","Fiscal policy is set by changing interest rates."],["Monetary Policy","Central banks use interest rates to influence the economy.","Monetary policy is decided by setting tax rates."]]]],
 [["International Economics",[["Comparative Advantage","A country has a comparative advantage when its opportunity cost is lower.","Trade benefits only the country with an absolute advantage."],["Exchange Rates","A currency depreciation makes a country's exports cheaper abroad.","A currency depreciation makes a country's imports cheaper."]]],
  ["Economic Thinking",[["Marginal Analysis","Rational decisions compare marginal benefit with marginal cost.","Rational decisions compare total benefit with sunk costs."],["Reading Economic Data","Real values are adjusted for inflation.","Nominal values are adjusted for inflation."]]]]]}
]$json$::jsonb;
  s jsonb; lv jsonb; md jsonb; ls jsonb; src record;
  sid uuid; lid uuid; mid uuid; lsid uuid; qzid uuid; qid uuid; xid uuid;
  si int := 0; li int; mi int; lsi int; n int := 0; xi int;
  ttl text; t text; f text;
  video text := 'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/Big_Buck_Bunny_360_10s_1MB.mp4';
  tf jsonb := '[{"id":"true","text":"True"},{"id":"false","text":"False"}]'::jsonb;
begin
  for s in select value from jsonb_array_elements(doc) with ordinality order by ordinality loop
    si := si + 1;
    insert into public.subjects (name, slug, description, category, status, sort_order)
    values (s ->> 'n', lower(s ->> 'n'), s ->> 'd', s ->> 'c', 'published', si) returning id into sid;
    li := 0;
    for lv in select value from jsonb_array_elements(s -> 'L') with ordinality order by ordinality loop
      li := li + 1;
      select id into lid from public.levels where subject_id = sid and level_no = li;
      mi := 0;
      for md in select value from jsonb_array_elements(lv) with ordinality order by ordinality loop
        mi := mi + 1;
        insert into public.modules (subject_id, level_id, title, description, sort_order, status)
        values (sid, lid, md ->> 0, 'Core ideas and guided practice for ' || (md ->> 0) || '.', mi, 'published') returning id into mid;
        lsi := 0;
        for ls in select value from jsonb_array_elements(md -> 1) with ordinality order by ordinality loop
          lsi := lsi + 1; n := n + 1;
          ttl := ls ->> 0; t := ls ->> 1; f := ls ->> 2;
          insert into public.lessons (module_id, title, description, video_url, duration_minutes, objectives, materials, sort_order, status)
          values (mid, ttl, 'A short video lesson on ' || ttl || ', with worked examples and a quiz to check your understanding.',
            video, 8 + (n * 3) % 9,
            array['Explain the key ideas of ' || ttl, 'Apply ' || ttl || ' to exam-style questions', 'Check your understanding with a short quiz'],
            jsonb_build_array(jsonb_build_object('title', 'Further reading: ' || (s ->> 'n') || ' (OpenStax)', 'url', s ->> 'r')),
            lsi, 'published') returning id into lsid;
          insert into public.quizzes (lesson_id, title, status) values (lsid, ttl || ' quiz', 'published') returning id into qzid;
          insert into public.questions (quiz_id, kind, prompt, options, sort_order)
          values (qzid, 'multiple_choice', 'Which statement about ' || ttl || ' is correct?',
            case when n % 2 = 0
              then jsonb_build_array(jsonb_build_object('id', 'a', 'text', t), jsonb_build_object('id', 'b', 'text', f), jsonb_build_object('id', 'c', 'text', 'Neither statement is correct.'))
              else jsonb_build_array(jsonb_build_object('id', 'a', 'text', f), jsonb_build_object('id', 'b', 'text', t), jsonb_build_object('id', 'c', 'text', 'Neither statement is correct.'))
            end, 1) returning id into qid;
          insert into public.question_keys (question_id, correct_option_id, explanation)
          values (qid, case when n % 2 = 0 then 'a' else 'b' end, t);
          insert into public.questions (quiz_id, kind, prompt, options, sort_order)
          values (qzid, 'true_false', case when n % 3 = 0 then t else f end, tf, 2) returning id into qid;
          insert into public.question_keys (question_id, correct_option_id, explanation)
          values (qid, case when n % 3 = 0 then 'true' else 'false' end,
            case when n % 3 = 0 then 'This statement is correct.' else 'This statement is false. ' || t end);
        end loop;
      end loop;

      select id into xid from public.exams where level_id = lid;
      xi := 0;
      for src in
        select q.kind, q.prompt, q.options, k.correct_option_id, k.explanation
        from public.questions q
        join public.question_keys k on k.question_id = q.id
        join public.quizzes z on z.id = q.quiz_id
        join public.lessons l on l.id = z.lesson_id
        join public.modules m on m.id = l.module_id
        where m.level_id = lid
        order by m.sort_order, l.sort_order, q.sort_order
      loop
        xi := xi + 1;
        insert into public.questions (exam_id, kind, prompt, options, sort_order)
        values (xid, src.kind, src.prompt, src.options, xi) returning id into qid;
        insert into public.question_keys (question_id, correct_option_id, explanation) values (qid, src.correct_option_id, src.explanation);
      end loop;
      update public.exams set status = 'published' where id = xid;
    end loop;

    insert into public.modules (subject_id, title, description, is_bonus, required_points, sort_order, status)
    values (sid, 'Exam Strategy Lab', 'Timed practice techniques for ' || (s ->> 'n') || ' entrance questions.', true, 100, 1, 'published') returning id into mid;
    insert into public.lessons (module_id, title, description, video_url, duration_minutes, objectives, materials, is_required, points_reward, sort_order, status)
    values (mid, 'Managing Time in ' || (s ->> 'n') || ' Exams', 'How to plan your time, pick questions and check your work under pressure.', video, 12,
      array['Plan your time across a full paper', 'Decide which questions to answer first', 'Check answers efficiently'],
      jsonb_build_array(jsonb_build_object('title', 'Further reading: ' || (s ->> 'n') || ' (OpenStax)', 'url', s ->> 'r')), false, 10, 1, 'published');
    insert into public.modules (subject_id, title, description, is_bonus, required_points, sort_order, status)
    values (sid, 'University Challenge Problems', 'Harder problems in the style of first-year ' || (s ->> 'n') || ' courses.', true, 300, 2, 'published') returning id into mid;
    insert into public.lessons (module_id, title, description, video_url, duration_minutes, objectives, materials, is_required, points_reward, sort_order, status)
    values (mid, 'Thinking Like a ' || (s ->> 'n') || ' Undergraduate', 'A walkthrough of challenge problems that stretch what you have learned.', video, 15,
      array['Break a hard problem into smaller steps', 'Connect ideas from different modules', 'Explain your reasoning clearly'],
      jsonb_build_array(jsonb_build_object('title', 'Further reading: ' || (s ->> 'n') || ' (OpenStax)', 'url', s ->> 'r')), false, 15, 1, 'published');
  end loop;
end $seed$;