import { useGetCashAdvanceQuery } from "@/redux/slices/cashAdvance";
import { CashAdvanceData } from "@/types/cashadvance";
import { useCallback, useEffect, useRef, useState } from "react";

const PER_PAGE = 10;

export interface UseCashAdvanceListOptions {
  search: string;
  cash_advance_status: string;
  tabKey: string;
}

export function useCashAdvanceList({
  search,
  cash_advance_status,
  tabKey,
}: UseCashAdvanceListOptions) {
  const [perPage, setPerPage] = useState(PER_PAGE);
  const [cachedData, setCachedData] = useState<
    Record<string, CashAdvanceData[]>
  >({});
  const isLoadingMore = useRef(false);

  // Reset per_page when search/cash_advance_status/tab changes
  useEffect(() => {
    setPerPage(PER_PAGE);
  }, [search, cash_advance_status, tabKey]);

  const queryParams = {
    page: 1,
    per_page: perPage,
    ...(search ? { search } : {}),
    ...(cash_advance_status && cash_advance_status !== "all"
      ? { cash_advance_status }
      : {}),
  };

  const { data, isLoading, isFetching, refetch } = useGetCashAdvanceQuery(
    queryParams,
    { refetchOnMountOrArgChange: false },
  );

  console.log("cash advance data", cash_advance_status);

  const items: CashAdvanceData[] = data?.data?.data ?? [];
  const total = data?.data?.total ?? 0;
  const hasMore = items.length < total;

  // Cache results per tab+search+cash_advance_status key
  const cacheKey = `${tabKey}__${search}__${cash_advance_status}__${perPage}`;
  useEffect(() => {
    if (items.length > 0) {
      setCachedData((prev) => ({ ...prev, [cacheKey]: items }));
    }
  }, [cacheKey, items.length]);

  const loadMore = useCallback(() => {
    if (isFetching || isLoadingMore.current || !hasMore) return;
    isLoadingMore.current = true;
    setPerPage((prev) => prev + PER_PAGE);
    // Reset flag after a tick
    setTimeout(() => {
      isLoadingMore.current = false;
    }, 500);
  }, [isFetching, hasMore]);

  const reset = useCallback(() => {
    setPerPage(PER_PAGE);
  }, []);

  return {
    items,
    total,
    hasMore,
    isLoading: isLoading && perPage === PER_PAGE,
    isFetchingMore: isFetching && perPage > PER_PAGE,
    refetch,
    loadMore,
    reset,
  };
}
