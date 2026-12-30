-- Module 4: Notifications & backup history. Safe to run more than once.
BEGIN;

CREATE TABLE IF NOT EXISTS public.notifications (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    type        VARCHAR(50) NOT NULL,
    data        JSONB NOT NULL DEFAULT '{}'::jsonb,
    link        VARCHAR(255),
    source_key  VARCHAR(80),
    is_read     BOOLEAN NOT NULL DEFAULT FALSE,
    read_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user
    ON public.notifications (user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS public.backup_logs (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    action       VARCHAR(20) NOT NULL CHECK (action IN ('backup', 'restore')),
    actor_email  VARCHAR(255) NOT NULL,
    record_count INTEGER NOT NULL,
    checksum     VARCHAR(64) NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Training point awarded / changed / removed.
-- One transaction may touch the same record twice (the DB trigger awards the raw weight,
-- then the API applies the category cap), so changes are merged into one notification.
CREATE OR REPLACE FUNCTION public.fn_notify_training_point() RETURNS trigger
    LANGUAGE plpgsql SET search_path = public
    AS $$
DECLARE
    v_row      training_points%ROWTYPE;
    v_title    TEXT;
    v_type     TEXT;
    v_old      NUMERIC;
    v_new      NUMERIC;
    v_key      TEXT;
    v_existing notifications%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_row := OLD; v_type := 'points_removed'; v_old := OLD.points; v_new := 0;
    ELSIF TG_OP = 'INSERT' THEN
        v_row := NEW; v_type := 'points_awarded'; v_old := 0; v_new := NEW.points;
    ELSE
        IF OLD.points IS NOT DISTINCT FROM NEW.points THEN
            RETURN NULL;
        END IF;
        v_row := NEW; v_type := 'points_updated'; v_old := OLD.points; v_new := NEW.points;
    END IF;

    SELECT e.title INTO v_title
    FROM event_registrations r JOIN events e ON e.id = r.event_id
    WHERE r.id = v_row.registration_id;

    IF v_title IS NULL THEN
        RETURN NULL;
    END IF;

    v_key := 'points:' || v_row.registration_id;

    -- created_at = NOW() identifies rows written by this same transaction.
    SELECT * INTO v_existing FROM notifications
    WHERE user_id = v_row.user_id AND source_key = v_key AND created_at = NOW()
    LIMIT 1;

    IF FOUND THEN
        v_old := COALESCE((v_existing.data->>'oldPoints')::numeric, 0);
        IF v_old = v_new THEN
            DELETE FROM notifications WHERE id = v_existing.id;
            RETURN NULL;
        END IF;
        v_type := CASE WHEN v_old = 0 THEN 'points_awarded'
                       WHEN v_new = 0 THEN 'points_removed'
                       ELSE 'points_updated' END;
        UPDATE notifications
        SET type = v_type,
            data = jsonb_build_object('eventTitle', v_title, 'semester', v_row.semester,
                                      'points', v_new, 'oldPoints', v_old)
        WHERE id = v_existing.id;
    ELSE
        INSERT INTO notifications (user_id, type, data, link, source_key)
        VALUES (v_row.user_id, v_type,
                jsonb_build_object('eventTitle', v_title, 'semester', v_row.semester,
                                   'points', v_new, 'oldPoints', v_old),
                '/training-points', v_key);
    END IF;
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_notify_participation_rejected() RETURNS trigger
    LANGUAGE plpgsql SET search_path = public
    AS $$
BEGIN
    INSERT INTO notifications (user_id, type, data, link)
    SELECT NEW.user_id, 'participation_rejected',
           jsonb_build_object('eventTitle', e.title, 'note', NEW.note), '/my-events'
    FROM events e WHERE e.id = NEW.event_id;
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_notify_event_changed() RETURNS trigger
    LANGUAGE plpgsql SET search_path = public
    AS $$
BEGIN
    INSERT INTO notifications (user_id, type, data, link)
    SELECT r.user_id, 'event_updated',
           jsonb_build_object('eventTitle', NEW.title, 'startTime', NEW.start_time,
                              'location', NEW.location),
           '/events/' || NEW.id
    FROM event_registrations r
    WHERE r.event_id = NEW.id AND r.result = 'pending';
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_notify_complaint_status() RETURNS trigger
    LANGUAGE plpgsql SET search_path = public
    AS $$
BEGIN
    INSERT INTO notifications (user_id, type, data, link)
    VALUES (NEW.user_id, 'complaint_' || NEW.status::text,
            jsonb_build_object('title', NEW.title, 'response', NEW.response), '/complaints');
    RETURN NULL;
END;
$$;

-- Tell every active account holding complaints:manage about a new complaint.
CREATE OR REPLACE FUNCTION public.fn_notify_complaint_submitted() RETURNS trigger
    LANGUAGE plpgsql SET search_path = public
    AS $$
BEGIN
    -- No link: the /complaints page only shows the viewer's own complaints.
    INSERT INTO notifications (user_id, type, data)
    SELECT u.id, 'complaint_submitted',
           jsonb_build_object('title', NEW.title, 'studentName', s.full_name)
    FROM users u
    JOIN users s ON s.id = NEW.user_id
    WHERE u.is_active AND u.id <> NEW.user_id
      AND EXISTS (
          SELECT 1
          FROM system_roles sr
          JOIN role_permissions rp ON rp.role_id = sr.id
          JOIN permissions p ON p.id = rp.permission_id
          WHERE p.code = 'complaints:manage'
            AND (sr.id = u.custom_role_id
                 OR (u.custom_role_id IS NULL AND sr.code = UPPER(u.role::text)))
      );
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_training_points_notify ON public.training_points;
CREATE TRIGGER trg_training_points_notify
    AFTER INSERT OR UPDATE OF points OR DELETE ON public.training_points
    FOR EACH ROW EXECUTE FUNCTION public.fn_notify_training_point();

DROP TRIGGER IF EXISTS trg_event_registrations_notify_rejected ON public.event_registrations;
CREATE TRIGGER trg_event_registrations_notify_rejected
    AFTER UPDATE OF result ON public.event_registrations
    FOR EACH ROW
    WHEN (NEW.result = 'unsuccessful' AND OLD.result IS DISTINCT FROM NEW.result)
    EXECUTE FUNCTION public.fn_notify_participation_rejected();

DROP TRIGGER IF EXISTS trg_events_notify_changed ON public.events;
CREATE TRIGGER trg_events_notify_changed
    AFTER UPDATE OF start_time, end_time, location ON public.events
    FOR EACH ROW
    WHEN (OLD.start_time IS DISTINCT FROM NEW.start_time
          OR OLD.end_time IS DISTINCT FROM NEW.end_time
          OR OLD.location IS DISTINCT FROM NEW.location)
    EXECUTE FUNCTION public.fn_notify_event_changed();

DROP TRIGGER IF EXISTS trg_complaints_notify_status ON public.complaints;
CREATE TRIGGER trg_complaints_notify_status
    AFTER UPDATE OF status ON public.complaints
    FOR EACH ROW
    WHEN (OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION public.fn_notify_complaint_status();

DROP TRIGGER IF EXISTS trg_complaints_notify_submitted ON public.complaints;
CREATE TRIGGER trg_complaints_notify_submitted
    AFTER INSERT ON public.complaints
    FOR EACH ROW EXECUTE FUNCTION public.fn_notify_complaint_submitted();

COMMIT;
