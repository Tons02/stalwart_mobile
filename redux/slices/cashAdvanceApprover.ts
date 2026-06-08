import {
  ApproverCashAdvanceItem,
  ApproverListResponse,
} from "@/types/cashAdvanceApprover";
import { apiSlice } from "./apiSlice";

export const cashAdvanceApproverApi = apiSlice
  .enhanceEndpoints({
    addTagTypes: [
      "CashAdvance",
      "CashAdvanceSingle",
      "CashAdvanceDraft",
      "ApproverList",
      "ApproverHistory",
    ],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      getForApproval: builder.query<
        ApproverListResponse,
        { page: number; per_page: number; search?: string }
      >({
        query: ({ page, per_page, search }) => ({
          url: "/cash-advance-for-approve",
          params: { page, per_page, search: search || undefined },
        }),
        providesTags: ["ApproverList"],
      }),

      getApproverHistory: builder.query<
        ApproverListResponse,
        { page: number; per_page: number; search?: string }
      >({
        query: ({ page, per_page, search }) => ({
          url: "/cash-advance-approver-history",
          params: { page, per_page, search: search || undefined },
        }),
        providesTags: ["ApproverHistory"],
      }),

      getSingleForApprover: builder.query<
        { data: ApproverCashAdvanceItem },
        number
      >({
        query: (id) => `/cash-advance/${id}`,
      }),

      approveRequest: builder.mutation<{ message: string }, number>({
        query: (caApproversHistoriesId) => ({
          url: `/cash-advance-approve/${caApproversHistoriesId}`,
          method: "PATCH",
        }),
        invalidatesTags: ["ApproverList", "ApproverHistory"],
      }),

      rejectRequest: builder.mutation<
        { message: string },
        { caApproversHistoriesId: number; remarks: string }
      >({
        query: ({ caApproversHistoriesId, remarks }) => ({
          url: `/cash-advance-reject/${caApproversHistoriesId}`,
          method: "PATCH",
          body: { remarks },
        }),
        invalidatesTags: ["ApproverList", "ApproverHistory"],
      }),
    }),
  });

export const {
  useGetForApprovalQuery,
  useGetApproverHistoryQuery,
  useGetSingleForApproverQuery,
  useLazyGetSingleForApproverQuery,
  useApproveRequestMutation,
  useRejectRequestMutation,
} = cashAdvanceApproverApi;
