--
-- PostgreSQL database dump
--


-- Dumped from database version 19.0
-- Dumped by pg_dump version 19.0

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: complaint_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.complaint_status AS ENUM (
    'open',
    'in_review',
    'resolved',
    'rejected'
);


--
-- Name: registration_result; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.registration_result AS ENUM (
    'pending',
    'successful',
    'unsuccessful'
);


--
-- Name: user_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.user_role AS ENUM (
    'student',
    'manager',
    'admin'
);


--
-- Name: fn_set_registration_evaluated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_set_registration_evaluated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.result IN ('successful', 'unsuccessful') THEN
        IF NEW.evaluated_at IS NULL THEN
            NEW.evaluated_at := NOW();
        END IF;
    ELSE
        NEW.evaluated_at := NULL;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: fn_set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;


--
-- Name: fn_sync_training_point(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_sync_training_point() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_category_id BIGINT;
    v_semester VARCHAR(20);
    v_point_weight_id BIGINT;
    v_points NUMERIC(5,2);
BEGIN
    IF NEW.result = 'successful' THEN
        SELECT category_id, semester
        INTO v_category_id, v_semester
        FROM events
        WHERE id = NEW.event_id;

        SELECT id, points
        INTO v_point_weight_id, v_points
        FROM point_weights
        WHERE category_id = v_category_id
          AND participation_type_id = NEW.participation_type_id;

        IF v_point_weight_id IS NULL THEN
            RAISE EXCEPTION 'No point_weight configured for category_id=% and participation_type_id=%',
                v_category_id, NEW.participation_type_id;
        END IF;

        INSERT INTO training_points (
            registration_id,
            user_id,
            point_weight_id,
            semester,
            points,
            awarded_at
        )
        VALUES (
            NEW.id,
            NEW.user_id,
            v_point_weight_id,
            v_semester,
            v_points,
            NOW()
        )
        ON CONFLICT (registration_id) DO UPDATE
        SET user_id = EXCLUDED.user_id,
            point_weight_id = EXCLUDED.point_weight_id,
            semester = EXCLUDED.semester,
            points = EXCLUDED.points,
            awarded_at = NOW();
    ELSE
        DELETE FROM training_points
        WHERE registration_id = NEW.id;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: fn_validate_complaint_resolver(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_validate_complaint_resolver() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_role user_role;
BEGIN
    IF NEW.resolved_by IS NOT NULL THEN
        SELECT role INTO v_role
        FROM users
        WHERE id = NEW.resolved_by;

        IF v_role IS NULL OR v_role NOT IN ('manager', 'admin') THEN
            RAISE EXCEPTION 'Resolver user % must have role manager or admin', NEW.resolved_by;
        END IF;
    END IF;

    IF NEW.status IN ('resolved', 'rejected') AND NEW.resolved_at IS NULL THEN
        NEW.resolved_at := NOW();
    ELSIF NEW.status IN ('open', 'in_review') THEN
        NEW.resolved_at := NULL;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: fn_validate_event_manager(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_validate_event_manager() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_role user_role;
BEGIN
    SELECT role INTO v_role
    FROM users
    WHERE id = NEW.manager_id;

    IF v_role IS NULL OR v_role NOT IN ('manager', 'admin') THEN
        RAISE EXCEPTION 'User % must have role manager or admin to manage events', NEW.manager_id;
    END IF;

    RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: complaints; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.complaints (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    registration_id bigint,
    title character varying(255) NOT NULL,
    description text NOT NULL,
    status public.complaint_status DEFAULT 'open'::public.complaint_status NOT NULL,
    response text,
    resolved_by bigint,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_complaints_resolution CHECK ((((status = ANY (ARRAY['resolved'::public.complaint_status, 'rejected'::public.complaint_status])) AND (resolved_at IS NOT NULL)) OR (status = ANY (ARRAY['open'::public.complaint_status, 'in_review'::public.complaint_status]))))
);


--
-- Name: complaints_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.complaints ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.complaints_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: event_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.event_categories (
    id bigint NOT NULL,
    code character varying(50) NOT NULL,
    name character varying(150) NOT NULL,
    description text,
    max_points_per_semester numeric(5,2),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT event_categories_max_points_per_semester_check CHECK (((max_points_per_semester IS NULL) OR (max_points_per_semester >= (0)::numeric)))
);


--
-- Name: event_categories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.event_categories ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.event_categories_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: event_registrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.event_registrations (
    id bigint NOT NULL,
    event_id bigint NOT NULL,
    user_id bigint NOT NULL,
    participation_type_id bigint NOT NULL,
    result public.registration_result DEFAULT 'pending'::public.registration_result NOT NULL,
    registered_at timestamp with time zone DEFAULT now() NOT NULL,
    evaluated_at timestamp with time zone,
    note text
);


--
-- Name: event_registrations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.event_registrations ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.event_registrations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.events (
    id bigint NOT NULL,
    category_id bigint NOT NULL,
    manager_id bigint NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    semester character varying(20) NOT NULL,
    location character varying(255),
    start_time timestamp with time zone NOT NULL,
    end_time timestamp with time zone NOT NULL,
    max_participants integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_events_time_range CHECK ((end_time > start_time)),
    CONSTRAINT events_max_participants_check CHECK (((max_participants IS NULL) OR (max_participants > 0))),
    CONSTRAINT events_semester_check CHECK (((semester)::text ~ '^[0-9]{4}-[1-3]$'::text))
);


--
-- Name: events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.events ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: participation_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.participation_types (
    id bigint NOT NULL,
    code character varying(50) NOT NULL,
    name character varying(100) NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: participation_types_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.participation_types ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.participation_types_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permissions (
    id bigint NOT NULL,
    code character varying(80) NOT NULL,
    name character varying(150) NOT NULL,
    module character varying(30) NOT NULL,
    description text,
    created_at timestamp(6) with time zone DEFAULT now() NOT NULL
);


--
-- Name: permissions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.permissions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: permissions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.permissions_id_seq OWNED BY public.permissions.id;


--
-- Name: point_weights; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.point_weights (
    id bigint NOT NULL,
    category_id bigint NOT NULL,
    participation_type_id bigint NOT NULL,
    points numeric(5,2) NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT point_weights_points_check CHECK ((points >= (0)::numeric))
);


--
-- Name: point_weights_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.point_weights ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.point_weights_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.role_permissions (
    role_id bigint NOT NULL,
    permission_id bigint NOT NULL,
    created_at timestamp(6) with time zone DEFAULT now() NOT NULL
);


--
-- Name: system_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.system_roles (
    id bigint NOT NULL,
    code character varying(50) NOT NULL,
    name character varying(100) NOT NULL,
    description text,
    base_role public.user_role DEFAULT 'student'::public.user_role NOT NULL,
    is_system boolean DEFAULT false NOT NULL,
    created_at timestamp(6) with time zone DEFAULT now() NOT NULL,
    updated_at timestamp(6) with time zone DEFAULT now() NOT NULL
);


--
-- Name: system_roles_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.system_roles_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: system_roles_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.system_roles_id_seq OWNED BY public.system_roles.id;


--
-- Name: training_points; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.training_points (
    id bigint NOT NULL,
    registration_id bigint NOT NULL,
    user_id bigint NOT NULL,
    point_weight_id bigint,
    semester character varying(20) NOT NULL,
    points numeric(5,2) NOT NULL,
    awarded_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT training_points_points_check CHECK ((points >= (0)::numeric))
);


--
-- Name: training_points_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.training_points ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.training_points_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id bigint NOT NULL,
    student_code character varying(30),
    full_name character varying(150) NOT NULL,
    email character varying(255) NOT NULL,
    password_hash text NOT NULL,
    role public.user_role DEFAULT 'student'::public.user_role NOT NULL,
    faculty character varying(150),
    class_name character varying(50),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    custom_role_id bigint,
    CONSTRAINT chk_users_student_code CHECK (((role <> 'student'::public.user_role) OR (student_code IS NOT NULL)))
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.users ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: v_event_registration_details; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_event_registration_details AS
 SELECT er.id AS registration_id,
    u.student_code,
    u.full_name AS student_name,
    e.semester,
    e.title AS event_title,
    ec.name AS category_name,
    pt.name AS participation_type,
    er.result,
    (COALESCE(tp.points, 0.00))::numeric(5,2) AS points,
    er.registered_at,
    er.evaluated_at,
    tp.awarded_at
   FROM (((((public.event_registrations er
     JOIN public.users u ON ((u.id = er.user_id)))
     JOIN public.events e ON ((e.id = er.event_id)))
     JOIN public.event_categories ec ON ((ec.id = e.category_id)))
     JOIN public.participation_types pt ON ((pt.id = er.participation_type_id)))
     LEFT JOIN public.training_points tp ON ((tp.registration_id = er.id)));


--
-- Name: v_student_semester_points; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_student_semester_points AS
 SELECT u.id AS user_id,
    u.student_code,
    u.full_name,
    u.faculty,
    u.class_name,
    tp.semester,
    count(tp.id) AS completed_events,
    (COALESCE(sum(tp.points), 0.00))::numeric(7,2) AS total_points
   FROM (public.users u
     JOIN public.training_points tp ON ((tp.user_id = u.id)))
  WHERE (u.role = 'student'::public.user_role)
  GROUP BY u.id, u.student_code, u.full_name, u.faculty, u.class_name, tp.semester;


--
-- Name: permissions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions ALTER COLUMN id SET DEFAULT nextval('public.permissions_id_seq'::regclass);


--
-- Name: system_roles id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_roles ALTER COLUMN id SET DEFAULT nextval('public.system_roles_id_seq'::regclass);


--
-- Name: complaints complaints_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_pkey PRIMARY KEY (id);


--
-- Name: event_categories event_categories_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_categories
    ADD CONSTRAINT event_categories_code_key UNIQUE (code);


--
-- Name: event_categories event_categories_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_categories
    ADD CONSTRAINT event_categories_name_key UNIQUE (name);


--
-- Name: event_categories event_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_categories
    ADD CONSTRAINT event_categories_pkey PRIMARY KEY (id);


--
-- Name: event_registrations event_registrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_registrations
    ADD CONSTRAINT event_registrations_pkey PRIMARY KEY (id);


--
-- Name: events events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_pkey PRIMARY KEY (id);


--
-- Name: participation_types participation_types_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.participation_types
    ADD CONSTRAINT participation_types_code_key UNIQUE (code);


--
-- Name: participation_types participation_types_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.participation_types
    ADD CONSTRAINT participation_types_name_key UNIQUE (name);


--
-- Name: participation_types participation_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.participation_types
    ADD CONSTRAINT participation_types_pkey PRIMARY KEY (id);


--
-- Name: permissions permissions_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_code_key UNIQUE (code);


--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- Name: point_weights point_weights_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.point_weights
    ADD CONSTRAINT point_weights_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (role_id, permission_id);


--
-- Name: system_roles system_roles_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_roles
    ADD CONSTRAINT system_roles_code_key UNIQUE (code);


--
-- Name: system_roles system_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_roles
    ADD CONSTRAINT system_roles_pkey PRIMARY KEY (id);


--
-- Name: training_points training_points_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_points
    ADD CONSTRAINT training_points_pkey PRIMARY KEY (id);


--
-- Name: training_points training_points_registration_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_points
    ADD CONSTRAINT training_points_registration_id_key UNIQUE (registration_id);


--
-- Name: event_registrations uq_event_registrations_event_user; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_registrations
    ADD CONSTRAINT uq_event_registrations_event_user UNIQUE (event_id, user_id);


--
-- Name: event_registrations uq_event_registrations_id_user; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_registrations
    ADD CONSTRAINT uq_event_registrations_id_user UNIQUE (id, user_id);


--
-- Name: point_weights uq_point_weights_category_type; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.point_weights
    ADD CONSTRAINT uq_point_weights_category_type UNIQUE (category_id, participation_type_id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_student_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_student_code_key UNIQUE (student_code);


--
-- Name: idx_complaints_registration_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_complaints_registration_id ON public.complaints USING btree (registration_id) WHERE (registration_id IS NOT NULL);


--
-- Name: idx_complaints_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_complaints_status ON public.complaints USING btree (status);


--
-- Name: idx_complaints_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_complaints_user_id ON public.complaints USING btree (user_id);


--
-- Name: idx_event_registrations_participation_type_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_event_registrations_participation_type_id ON public.event_registrations USING btree (participation_type_id);


--
-- Name: idx_event_registrations_result; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_event_registrations_result ON public.event_registrations USING btree (result);


--
-- Name: idx_event_registrations_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_event_registrations_user_id ON public.event_registrations USING btree (user_id);


--
-- Name: idx_events_category_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_category_id ON public.events USING btree (category_id);


--
-- Name: idx_events_manager_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_manager_id ON public.events USING btree (manager_id);


--
-- Name: idx_events_semester; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_semester ON public.events USING btree (semester);


--
-- Name: idx_role_permissions_permission_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_role_permissions_permission_id ON public.role_permissions USING btree (permission_id);


--
-- Name: idx_training_points_user_semester; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_training_points_user_semester ON public.training_points USING btree (user_id, semester);


--
-- Name: idx_users_custom_role_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_custom_role_id ON public.users USING btree (custom_role_id);


--
-- Name: idx_users_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_role ON public.users USING btree (role);


--
-- Name: complaints trg_complaints_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_complaints_set_updated_at BEFORE UPDATE ON public.complaints FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();


--
-- Name: complaints trg_complaints_validate_resolver; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_complaints_validate_resolver BEFORE INSERT OR UPDATE OF resolved_by, status ON public.complaints FOR EACH ROW EXECUTE FUNCTION public.fn_validate_complaint_resolver();


--
-- Name: event_registrations trg_event_registrations_evaluated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_event_registrations_evaluated_at BEFORE INSERT OR UPDATE OF result ON public.event_registrations FOR EACH ROW EXECUTE FUNCTION public.fn_set_registration_evaluated_at();


--
-- Name: event_registrations trg_event_registrations_sync_training_point; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_event_registrations_sync_training_point AFTER INSERT OR UPDATE OF result, participation_type_id, event_id ON public.event_registrations FOR EACH ROW EXECUTE FUNCTION public.fn_sync_training_point();


--
-- Name: events trg_events_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_events_set_updated_at BEFORE UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();


--
-- Name: events trg_events_validate_manager; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_events_validate_manager BEFORE INSERT OR UPDATE OF manager_id ON public.events FOR EACH ROW EXECUTE FUNCTION public.fn_validate_event_manager();


--
-- Name: point_weights trg_point_weights_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_point_weights_set_updated_at BEFORE UPDATE ON public.point_weights FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();


--
-- Name: users trg_users_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_users_set_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();


--
-- Name: complaints complaints_registration_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES public.event_registrations(id) ON DELETE SET NULL;


--
-- Name: complaints complaints_resolved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: complaints complaints_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: event_registrations event_registrations_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_registrations
    ADD CONSTRAINT event_registrations_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.events(id) ON DELETE CASCADE;


--
-- Name: event_registrations event_registrations_participation_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_registrations
    ADD CONSTRAINT event_registrations_participation_type_id_fkey FOREIGN KEY (participation_type_id) REFERENCES public.participation_types(id) ON DELETE RESTRICT;


--
-- Name: event_registrations event_registrations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.event_registrations
    ADD CONSTRAINT event_registrations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: events events_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.event_categories(id) ON DELETE RESTRICT;


--
-- Name: events events_manager_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_manager_id_fkey FOREIGN KEY (manager_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: training_points fk_training_points_registration_owner; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_points
    ADD CONSTRAINT fk_training_points_registration_owner FOREIGN KEY (registration_id, user_id) REFERENCES public.event_registrations(id, user_id) ON DELETE CASCADE;


--
-- Name: point_weights point_weights_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.point_weights
    ADD CONSTRAINT point_weights_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.event_categories(id) ON DELETE RESTRICT;


--
-- Name: point_weights point_weights_participation_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.point_weights
    ADD CONSTRAINT point_weights_participation_type_id_fkey FOREIGN KEY (participation_type_id) REFERENCES public.participation_types(id) ON DELETE RESTRICT;


--
-- Name: role_permissions role_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.permissions(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.system_roles(id) ON DELETE CASCADE;


--
-- Name: training_points training_points_point_weight_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_points
    ADD CONSTRAINT training_points_point_weight_id_fkey FOREIGN KEY (point_weight_id) REFERENCES public.point_weights(id) ON DELETE SET NULL;


--
-- Name: training_points training_points_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_points
    ADD CONSTRAINT training_points_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: users users_custom_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_custom_role_id_fkey FOREIGN KEY (custom_role_id) REFERENCES public.system_roles(id) ON DELETE RESTRICT;


--
-- PostgreSQL database dump complete
--


