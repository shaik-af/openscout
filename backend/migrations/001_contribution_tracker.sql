-- OpenScout - Day 7
-- Contribution Tracker Database Migration
-- Additive and repeatable migration.
-- Preserves existing tables, records and permissions.

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.tracked_issues'::regclass
        AND conname = 'tracked_issues_status_check'
    ) THEN
        ALTER TABLE public.tracked_issues
        ADD CONSTRAINT tracked_issues_status_check
        CHECK (
            status IN (
                'interested',
                'in_progress',
                'submitted',
                'merged'
            )
        );
    END IF;
END;
$$;

DO $$
BEGIN
    IF to_regprocedure(
        'public.set_tracked_issues_updated_at()'
    ) IS NULL THEN
        CREATE FUNCTION public.set_tracked_issues_updated_at()
        RETURNS TRIGGER
        LANGUAGE plpgsql
        SET search_path = pg_catalog
        AS $function$
        BEGIN
            NEW.updated_at := clock_timestamp();
            RETURN NEW;
        END;
        $function$;
    END IF;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgrelid = 'public.tracked_issues'::regclass
        AND tgname = 'trg_tracked_issues_updated_at'
    ) THEN
        CREATE TRIGGER trg_tracked_issues_updated_at
        BEFORE UPDATE ON public.tracked_issues
        FOR EACH ROW
        EXECUTE FUNCTION public.set_tracked_issues_updated_at();
    END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS
    idx_tracked_issues_profile_updated_at
ON public.tracked_issues (
    profile_id,
    updated_at DESC
);

COMMIT;
