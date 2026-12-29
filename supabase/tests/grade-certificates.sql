-- Transactional regression tests: all fixture changes roll back in the inner block.
DO $$
DECLARE uid uuid; eid uuid; lid uuid; before_count int; after_count int; rejected boolean := false;
BEGIN
  SELECT p.id INTO uid FROM public.profiles p WHERE NOT public.has_role(p.id,'admin') LIMIT 1;
  SELECT e.id, e.level_id INTO eid,lid FROM public.exams e JOIN public.levels l ON l.id=e.level_id JOIN public.subjects s ON s.id=l.subject_id WHERE e.status='published' AND l.status='published' AND s.status='published' LIMIT 1;
  IF uid IS NULL OR eid IS NULL THEN RAISE EXCEPTION 'Tests require a student and published exam'; END IF;
  PERFORM set_config('request.jwt.claims',json_build_object('sub',uid,'role','authenticated')::text,true);
  BEGIN UPDATE public.profiles SET grade=CASE WHEN grade=10 THEN 11 ELSE 10 END WHERE id=uid;
  EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Student grade change was allowed'; END IF;
  BEGIN
    DELETE FROM public.exam_attempts WHERE user_id=uid AND exam_id IN (SELECT id FROM public.exams WHERE level_id=lid);
    INSERT INTO public.exam_attempts(user_id,exam_id,score,correct_count,total_count,passed) VALUES(uid,eid,0,0,1,false);
    SELECT count(*) INTO before_count FROM public.my_certificates() WHERE level_id=lid;
    IF before_count<>0 THEN RAISE EXCEPTION 'Failed exam earned a certificate'; END IF;
    INSERT INTO public.exam_attempts(user_id,exam_id,score,correct_count,total_count,passed) VALUES(uid,eid,100,1,1,true);
    SELECT count(*) INTO after_count FROM public.my_certificates() WHERE level_id=lid AND score=100;
    IF after_count<>1 THEN RAISE EXCEPTION 'Passed exam did not earn exactly one certificate'; END IF;
    INSERT INTO public.exam_attempts(user_id,exam_id,score,correct_count,total_count,passed) VALUES(uid,eid,100,1,1,true);
    SELECT count(*) INTO after_count FROM public.my_certificates() WHERE level_id=lid;
    IF after_count<>1 THEN RAISE EXCEPTION 'Retake duplicated certificate'; END IF;
    PERFORM set_config('request.jwt.claims','{"role":"authenticated"}',true);
    SELECT count(*) INTO after_count FROM public.my_certificates();
    IF after_count<>0 THEN RAISE EXCEPTION 'Missing identity saw certificates'; END IF;
    RAISE EXCEPTION USING ERRCODE='Z0001', MESSAGE='rollback fixtures';
  EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
  END;
END $$;
