import {
  CancelCashAdvancePayload,
  CashAdvanceApiResponse,
  CashAdvanceSingleApiResponse,
  CreateCashAdvancePayload,
} from "@/types/cashadvance";
import { apiSlice } from "./apiSlice";

export interface CashAdvanceListParams {
  page?: number;
  per_page?: number;
  search?: string;
  status?: string;
}

export const cashAdvanceApi = apiSlice
  .enhanceEndpoints({
    addTagTypes: ["CashAdvance", "CashAdvanceSingle", "CashAdvanceDraft"],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      getCashAdvance: builder.query<
        CashAdvanceApiResponse,
        CashAdvanceListParams
      >({
        query: (params) => ({ url: "/cash-advance", params }),
        providesTags: ["CashAdvance"],
      }),

      getCashAdvanceApprover: builder.query<CashAdvanceApiResponse, void>({
        query: () => ({
          url: "/cash-advance-approver",
          params: { pagination: "none" },
        }),
        providesTags: ["CashAdvance"],
      }),

      getSingleCashAdvance: builder.query<CashAdvanceSingleApiResponse, number>(
        {
          query: (id) => ({ url: `/cash-advance/${id}` }),
          providesTags: (_result, _error, id) => [
            { type: "CashAdvanceSingle", id },
          ],
        },
      ),

      createCashAdvance: builder.mutation<
        CashAdvanceSingleApiResponse,
        CreateCashAdvancePayload
      >({
        query: (formData) => ({
          url: `/cash-advance-request`,
          method: "POST",
          body: formData,
        }),
        invalidatesTags: ["CashAdvance"],
      }),

      updateCashAdvance: builder.mutation({
        query: ({ id, formData }) => ({
          url: `/cash-advance/${id}`,
          method: "PATCH",
          body: formData,
        }),
        invalidatesTags: ["CashAdvance"],
      }),

      cancelCashAdvance: builder.mutation<void, CancelCashAdvancePayload>({
        query: ({ id, remarks }) => ({
          url: `/cash-advance-cancel/${id}`,
          method: "PATCH",
          body: { remarks },
        }),
        invalidatesTags: ["CashAdvance"],
      }),
      // ── Draft endpoints ──────────────────────────────────────────
      getCashAdvanceDraft: builder.query<CashAdvanceApiResponse, void>({
        query: () => ({ url: "/cash-advance-draft" }),
        providesTags: ["CashAdvanceDraft"],
      }),

      createCashAdvanceDraft: builder.mutation<
        CashAdvanceSingleApiResponse,
        CreateCashAdvancePayload
      >({
        query: (formData) => ({
          url: `/cash-advance-create-draft`,
          method: "POST",
          body: formData,
        }),
        invalidatesTags: ["CashAdvanceDraft"],
      }),

      updateCashAdvanceDraft: builder.mutation<
        CashAdvanceSingleApiResponse,
        { id: number; formData: CreateCashAdvancePayload }
      >({
        query: ({ id, formData }) => ({
          url: `/cash-advance-update-draft/${id}`,
          method: "PATCH",
          body: formData,
        }),
        invalidatesTags: ["CashAdvanceDraft"],
      }),

      deleteCashAdvanceDraft: builder.mutation<void, number>({
        query: (id) => ({
          url: `/cash-advance-delete-draft/${id}`,
          method: "DELETE",
        }),
        invalidatesTags: ["CashAdvanceDraft"],
      }),
    }),
  });

export const {
  useGetCashAdvanceQuery,
  useGetCashAdvanceApproverQuery,
  useGetSingleCashAdvanceQuery,
  useLazyGetSingleCashAdvanceQuery,
  useCreateCashAdvanceMutation,
  useUpdateCashAdvanceMutation,
  useCancelCashAdvanceMutation,
  useGetCashAdvanceDraftQuery,
  useCreateCashAdvanceDraftMutation,
  useUpdateCashAdvanceDraftMutation,
  useDeleteCashAdvanceDraftMutation,
} = cashAdvanceApi;
