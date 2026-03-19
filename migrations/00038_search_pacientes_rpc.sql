-- Enable unaccent extension
CREATE EXTENSION IF NOT EXISTS unaccent;

-- Create immutable wrapper (needed for generated columns / indexes)
CREATE OR REPLACE FUNCTION public.immutable_unaccent(text)
RETURNS text AS $$
  SELECT public.unaccent('public.unaccent', $1);
$$ LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT;

-- Multi-tenant patient search with accent-insensitive matching
-- Each space-separated word must match at least one of: nombre, apellidos, expediente
CREATE OR REPLACE FUNCTION public.search_pacientes(
  search_term text,
  lim int DEFAULT 20,
  off_set int DEFAULT 0,
  org_id uuid DEFAULT NULL
)
RETURNS SETOF pacientes
LANGUAGE plpgsql STABLE
AS $$
DECLARE
  terms text[];
  term text;
  q text := 'SELECT * FROM pacientes WHERE deleted_at IS NULL';
BEGIN
  -- Multi-tenant filter
  IF org_id IS NOT NULL THEN
    q := q || ' AND organization_id = ' || quote_literal(org_id);
  END IF;

  terms := string_to_array(trim(search_term), ' ');
  FOREACH term IN ARRAY terms LOOP
    IF term <> '' THEN
      q := q || ' AND ('
        || 'immutable_unaccent(nombre) ILIKE ''%'' || immutable_unaccent(' || quote_literal(term) || ') || ''%'''
        || ' OR immutable_unaccent(apellidos) ILIKE ''%'' || immutable_unaccent(' || quote_literal(term) || ') || ''%'''
        || ' OR expediente ILIKE ''%'' || ' || quote_literal(term) || ' || ''%'''
        || ')';
    END IF;
  END LOOP;
  q := q || ' ORDER BY created_at DESC LIMIT ' || lim || ' OFFSET ' || off_set;
  RETURN QUERY EXECUTE q;
END;
$$;
