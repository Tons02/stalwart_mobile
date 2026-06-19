import { NotificationParams } from "@/types/globalparams";
import { NotificationApiResponse } from "@/types/systemnotification";
import { apiSlice } from "./apiSlice";

export const apiNotification = apiSlice
  .enhanceEndpoints({ addTagTypes: ["Notification"] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getNotification: builder.query<
        NotificationApiResponse,
        NotificationParams
      >({
        query: (params) => ({
          url: "/notification",
          params,
        }),
        providesTags: ["Notification"],
      }),
      readNotification: builder.mutation({
        query: (body) => ({
          url: `/notification-read`,
          method: "PATCH",
          body,
        }),
        invalidatesTags: ["Notification"],
      }),
      readAllNotification: builder.mutation({
        query: () => ({
          url: `/notification-read-all`,
          method: "PATCH",
        }),
        invalidatesTags: ["Notification"],
      }),
    }),
  });

export const {
  useGetNotificationQuery,
  useLazyGetNotificationQuery,
  useReadNotificationMutation,
  useReadAllNotificationMutation,
} = apiNotification;
