import { useQuery } from "@tanstack/react-query";
import { fetchAllPages } from "@/utils/api";
import type { EncounterRead } from "@/types";

/**
 * Inputs for the encounter-scoped context query.
 *
 * Accepts the host CARE app's `EncounterRead`-shaped object directly — the
 * patient and facility IDs are already nested inside it.
 */
export interface UseEncounterContextArgs {
  encounter: EncounterRead;
}

/**
 * Loose row types — we only consume these as chat context, so we don't
 * need full domain typing here.
 */
export type Row = Record<string, unknown>;

const ENDPOINTS = {
  symptoms: (patientId: string) => `/api/v1/patient/${patientId}/symptom/`,
  allergies: (patientId: string) =>
    `/api/v1/patient/${patientId}/allergy_intolerance/`,
  diagnoses: (patientId: string) => `/api/v1/patient/${patientId}/diagnosis/`,
  medicationRequests: (patientId: string) =>
    `/api/v1/patient/${patientId}/medication/request/`,
  medicationAdministrations: (patientId: string) =>
    `/api/v1/patient/${patientId}/medication/administration/`,
  questionnaireResponses: (patientId: string) =>
    `/api/v1/patient/${patientId}/questionnaire_response/`,
};

function usePaginatedEncounterList(
  resource: keyof typeof ENDPOINTS,
  { encounter }: UseEncounterContextArgs,
  extraQueryParams?: Record<string, string | number | boolean | undefined>,
) {
  const patientId = encounter.patient.id;
  const encounterId = encounter.id;

  return useQuery({
    enabled: Boolean(patientId && encounterId),
    queryKey: [
      "care-ask",
      resource,
      patientId,
      encounterId,
      extraQueryParams ?? null,
    ],
    queryFn: ({ signal }) =>
      fetchAllPages<Row>(ENDPOINTS[resource](patientId), {
        signal,
        queryParams: { encounter: encounterId, ...extraQueryParams },
      }),
    staleTime: 60_000,
  });
}

/**
 * Aggregates encounter-scoped clinical data needed for chat context.
 *
 * Each underlying query is paginated through to completion via
 * `fetchAllPages`, so consumers get the full list even when the API
 * paginates internally.
 */
export function useEncounterContext(args: UseEncounterContextArgs) {
  const symptoms = usePaginatedEncounterList("symptoms", args);
  const allergies = usePaginatedEncounterList("allergies", args);
  const diagnoses = usePaginatedEncounterList("diagnoses", args, {
    category: "encounter_diagnosis,chronic_condition",
  });
  const medicationRequests = usePaginatedEncounterList(
    "medicationRequests",
    args,
    { medications_only: true },
  );
  const medicationAdministrations = usePaginatedEncounterList(
    "medicationAdministrations",
    args,
  );
  const questionnaireResponses = usePaginatedEncounterList(
    "questionnaireResponses",
    args,
  );

  const queries = [
    symptoms,
    allergies,
    diagnoses,
    medicationRequests,
    medicationAdministrations,
    questionnaireResponses,
  ];

  return {
    symptoms,
    allergies,
    diagnoses,
    medicationRequests,
    medicationAdministrations,
    questionnaireResponses,
    isLoading: queries.some((q) => q.isLoading),
    isFetching: queries.some((q) => q.isFetching),
    error: queries.find((q) => q.error)?.error ?? null,
    refetch: () => Promise.all(queries.map((q) => q.refetch())),
    data: {
      symptoms: symptoms.data?.results ?? [],
      allergies: allergies.data?.results ?? [],
      diagnoses: diagnoses.data?.results ?? [],
      medicationRequests: medicationRequests.data?.results ?? [],
      medicationAdministrations: medicationAdministrations.data?.results ?? [],
      questionnaireResponses: questionnaireResponses.data?.results ?? [],
    },
  };
}

export type EncounterContext = ReturnType<typeof useEncounterContext>["data"];
