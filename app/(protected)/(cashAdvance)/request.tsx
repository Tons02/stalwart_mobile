import { useGetNotificationQuery } from "@/redux/slices/notification";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { CashAdvanceCard } from "@/components/cashAdvance/CashAdvanceCard";
import { CreateFormModal } from "@/components/cashAdvance/CreateFormModal";
import { DetailModal } from "@/components/cashAdvance/DetailModal";
import { EmptyState } from "@/components/cashAdvance/EmptyState";
import { InlineSearchBar } from "@/components/cashAdvance/InlineSearchBar";
import { SkeletonList } from "@/components/cashAdvance/SkeletonLoader";
import { SummaryStrip } from "@/components/cashAdvance/SummaryStrip";
import { UpdateFormModal } from "@/components/cashAdvance/UpdateFormModal";
import { useCashAdvanceList } from "@/hooks/useCashAdvanceList";
import {
  useDeleteCashAdvanceDraftMutation,
  useGetCashAdvanceDraftQuery,
  useLazyGetSingleCashAdvanceQuery,
} from "@/redux/slices/cashAdvance";
import {
  CashAdvanceData,
  formatCurrency,
  formatDate,
} from "@/types/cashadvance";
import { useLocalSearchParams } from "expo-router";
import Toast from "react-native-toast-message";

const { width } = Dimensions.get("window");

// ─── Tab definitions (reordered: Pending → My Requests → Drafts) ─────────────

const TABS: {
  key: string;
  label: string;
  icon: string;
  statusFilter?: string;
  hasSearch: boolean;
  hasFilter: boolean;
}[] = [
  {
    key: "pending",
    label: "Pending",
    icon: "⏳",
    statusFilter: "for_approval",
    hasSearch: true,
    hasFilter: false,
  },
  {
    key: "requests",
    label: "My Requests",
    icon: "📋",
    hasSearch: true,
    hasFilter: true,
  },
  {
    key: "drafts",
    label: "Drafts",
    icon: "📝",
    statusFilter: "draft",
    hasSearch: false,
    hasFilter: false,
  },
];

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All" },
  { value: "for_approval", label: "For Approval" },
  { value: "approved", label: "Approved" },
  { value: "disbursed", label: "Disbursed" },
  { value: "liquidated", label: "Liquidated" },
  { value: "rejected", label: "Rejected" },
];

// ─── Tab bar ──────────────────────────────────────────────────────────────────

function TabBar({
  activeTab,
  onTabPress,
  counts,
  countsLoading,
}: {
  activeTab: string;
  onTabPress: (key: string, idx: number) => void;
  counts: Record<string, number>;
  countsLoading: boolean;
}) {
  const indicatorAnim = useRef(new Animated.Value(0)).current;
  const tabWidth = width / TABS.length;

  // Initialize indicator to the active tab position on mount
  useEffect(() => {
    const activeIdx = TABS.findIndex((t) => t.key === activeTab);
    indicatorAnim.setValue(activeIdx * tabWidth);
  }, []);

  const handlePress = (key: string, idx: number) => {
    Animated.spring(indicatorAnim, {
      toValue: idx * tabWidth,
      useNativeDriver: true,
      tension: 60,
      friction: 9,
    }).start();
    onTabPress(key, idx);
  };

  return (
    <View style={styles.tabBarWrapper}>
      <View style={styles.tabBarContainer}>
        {TABS.map((tab, idx) => {
          const isActive = activeTab === tab.key;
          const count = counts[tab.key] ?? 0;
          return (
            <TouchableOpacity
              key={tab.key}
              style={styles.tab}
              onPress={() => handlePress(tab.key, idx)}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabIcon, isActive && styles.tabIconActive]}>
                {tab.icon}
              </Text>
              <Text
                style={[styles.tabLabel, isActive && styles.tabLabelActive]}
              >
                {tab.label}
              </Text>

              {/* Show skeleton pill while loading, real badge once loaded */}
              {countsLoading ? (
                <View style={styles.tabCountSkeleton} />
              ) : count > 0 ? (
                <View
                  style={[
                    styles.tabCountBadge,
                    isActive && styles.tabCountBadgeActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tabCountText,
                      isActive && styles.tabCountTextActive,
                    ]}
                  >
                    {count > 99 ? "99+" : count}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
      <Animated.View
        style={[
          styles.tabIndicator,
          { width: tabWidth, transform: [{ translateX: indicatorAnim }] },
        ]}
      />
    </View>
  );
}

// ─── Inline Status Filter chips ───────────────────────────────────────────────

function InlineStatusFilter({
  status,
  onStatusChange,
}: {
  status: string;
  onStatusChange: (v: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.filterChipsRow}
    >
      {STATUS_OPTIONS.map((opt) => {
        const isActive = status === opt.value;
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onStatusChange(opt.value)}
            style={[styles.filterChip, isActive && styles.filterChipActive]}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.filterChipText,
                isActive && styles.filterChipTextActive,
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

// ─── Draft Card ───────────────────────────────────────────────────────────────

function DraftCard({
  item,
  onEdit,
  onDelete,
  isDeleting,
}: {
  item: CashAdvanceData;
  onEdit: (item: CashAdvanceData) => void;
  onDelete: (item: CashAdvanceData) => void;
  isDeleting: boolean;
}) {
  const totalAmount = item.total_amount ?? 0;
  const particularsCount = item.particulars?.length ?? 0;

  return (
    <View style={styles.draftCard}>
      <View style={styles.draftCardHeader}>
        <View style={styles.draftBadgeRow}>
          <View style={styles.draftBadge}>
            <Text style={styles.draftBadgeText}>DRAFT</Text>
          </View>
          <Text style={styles.draftId}>CA-{item.id}</Text>
        </View>
        <Text style={styles.draftDate}>{formatDate(item.created_at)}</Text>
      </View>

      <Text style={styles.draftPurpose} numberOfLines={2}>
        {item.specific_purpose || "No purpose specified"}
      </Text>

      <View style={styles.draftMeta}>
        <View style={styles.draftMetaItem}>
          <Text style={styles.draftMetaLabel}>Amount</Text>
          <Text style={styles.draftMetaValue}>
            {formatCurrency(totalAmount)}
          </Text>
        </View>
        <View style={styles.draftMetaDivider} />
        <View style={styles.draftMetaItem}>
          <Text style={styles.draftMetaLabel}>Particulars</Text>
          <Text style={styles.draftMetaValue}>
            {particularsCount} item{particularsCount !== 1 ? "s" : ""}
          </Text>
        </View>
        {item.date_of_actual_use ? (
          <>
            <View style={styles.draftMetaDivider} />
            <View style={styles.draftMetaItem}>
              <Text style={styles.draftMetaLabel}>Use Date</Text>
              <Text style={styles.draftMetaValue}>
                {formatDate(item.date_of_actual_use)}
              </Text>
            </View>
          </>
        ) : null}
      </View>

      <View style={styles.draftActions}>
        <TouchableOpacity
          onPress={() => onDelete(item)}
          disabled={isDeleting}
          style={[
            styles.draftActionBtn,
            styles.draftDeleteBtn,
            isDeleting && { opacity: 0.5 },
          ]}
        >
          {isDeleting ? (
            <ActivityIndicator size="small" color="#DC2626" />
          ) : (
            <Text style={styles.draftDeleteText}>🗑 Delete</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onEdit(item)}
          style={[styles.draftActionBtn, styles.draftEditBtn]}
        >
          <Text style={styles.draftEditText}>✏️ Edit & Submit</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Drafts List Tab ──────────────────────────────────────────────────────────

function DraftsList({
  onEditDraft,
  onTabCount,
}: {
  onEditDraft: (item: CashAdvanceData) => void;
  onTabCount: (key: string, count: number) => void;
}) {
  const { data, isLoading, isFetching, refetch } =
    useGetCashAdvanceDraftQuery();
  const [deleteDraft] = useDeleteCashAdvanceDraftMutation();
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [selectedDraft, setSelectedDraft] = useState<CashAdvanceData | null>(
    null,
  );

  const drafts: CashAdvanceData[] = Array.isArray(data?.data)
    ? (data!.data as any)
    : ((data?.data as any)?.data ?? []);

  useEffect(() => {
    // Use total from API if available, fallback to array length
    const total = (data?.data as any)?.total ?? drafts.length;
    onTabCount("drafts", total);
  }, [data]);

  const handleDelete = (item: CashAdvanceData) => {
    setSelectedDraft(item);
    setDeleteModalVisible(true);
  };

  const confirmDelete = async () => {
    if (!selectedDraft) return;
    setDeletingId(selectedDraft.id);
    try {
      await deleteDraft(selectedDraft.id).unwrap();
      setDeleteModalVisible(false);
      setSelectedDraft(null);
      Toast.show({
        position: "bottom",
        type: "success",
        text1: "Draft Deleted",
        text2: `Draft CA-${selectedDraft.id} has been deleted.`,
      });
    } catch (err: any) {
      Toast.show({
        position: "bottom",
        type: "error",
        text1: "Delete Failed",
        text2: err?.data?.message ?? "Failed to delete draft.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  if (isLoading) {
    return (
      <ScrollView contentContainerStyle={styles.listContent}>
        <SkeletonList count={4} />
      </ScrollView>
    );
  }

  if (drafts.length === 0) {
    return (
      <ScrollView
        contentContainerStyle={[styles.listContent, { flex: 1 }]}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={refetch}
            tintColor="#2563EB"
          />
        }
      >
        <EmptyState tab="drafts" />
      </ScrollView>
    );
  }

  return (
    <>
      <FlatList
        data={drafts}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={refetch}
            tintColor="#2563EB"
          />
        }
        ListHeaderComponent={
          <View style={styles.draftsHeader}>
            <Text style={styles.draftsHeaderText}>
              {drafts.length} saved draft{drafts.length !== 1 ? "s" : ""}
            </Text>
            <Text style={styles.draftsHeaderSub}>
              Tap "Edit & Submit" to complete and submit
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <DraftCard
            item={item}
            onEdit={onEditDraft}
            onDelete={handleDelete}
            isDeleting={deletingId === item.id}
          />
        )}
      />

      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmContainer}>
            <View style={styles.deleteIconContainer}>
              <Text style={styles.deleteIcon}>🗑️</Text>
            </View>
            <Text style={styles.confirmTitle}>Delete Draft</Text>
            <Text style={styles.confirmDescription}>
              {selectedDraft
                ? `Are you sure you want to delete draft CA-${selectedDraft.id}?`
                : "Are you sure you want to delete this draft?"}
              {"\n\n"}This action cannot be undone.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => {
                  setDeleteModalVisible(false);
                  setSelectedDraft(null);
                }}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.primaryDangerBtn,
                  deletingId !== null && styles.disabledBtn,
                ]}
                disabled={deletingId !== null}
                onPress={confirmDelete}
              >
                {deletingId !== null ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.primaryDangerBtnText}>Delete</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

// ─── Per-tab list (requests & pending) ───────────────────────────────────────

function TabList({
  tabKey,
  onCardPress,
  onTabCount,
}: {
  tabKey: string;
  onCardPress: (item: CashAdvanceData) => void;
  onTabCount: (key: string, count: number) => void;
}) {
  const tabDef = TABS.find((t) => t.key === tabKey)!;
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(debounceRef.current);
  }, [search]);

  const effectiveStatus = tabDef.statusFilter
    ? tabDef.statusFilter
    : statusFilter;

  const {
    items,
    total, // ← total from API (all pages, not just loaded items)
    hasMore,
    isLoading,
    isFetchingMore,
    refetch,
    loadMore,
  } = useCashAdvanceList({
    search: debouncedSearch,
    cash_advance_status: effectiveStatus,
    tabKey,
  });

  // ✅ Use `total` from API so badge shows correct count even before all pages load
  useEffect(() => {
    if (total !== undefined) {
      onTabCount(tabKey, total);
    }
  }, [total]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
      const distanceFromBottom =
        contentSize.height - layoutMeasurement.height - contentOffset.y;
      if (distanceFromBottom < 200 && hasMore && !isFetchingMore) loadMore();
    },
    [hasMore, isFetchingMore, loadMore],
  );

  const ListHeaderContent = (
    <>
      {tabDef.hasSearch && (
        <View style={styles.inlineSearchContainer}>
          <InlineSearchBar
            search={search}
            onSearchChange={setSearch}
            placeholder={
              tabKey === "pending"
                ? "Search ID, purpose, requestor..."
                : "Search ID, purpose, requestor, branch..."
            }
          />
          {tabDef.hasFilter && (
            <InlineStatusFilter
              status={statusFilter}
              onStatusChange={setStatusFilter}
            />
          )}
        </View>
      )}
      {items.length > 0 && <SummaryStrip total={total} count={items.length} />}
    </>
  );

  if (isLoading) {
    return (
      <ScrollView contentContainerStyle={styles.listContent}>
        {tabDef.hasSearch && (
          <View style={styles.inlineSearchContainer}>
            <InlineSearchBar
              search={search}
              onSearchChange={setSearch}
              placeholder="Search..."
            />
            {tabDef.hasFilter && (
              <InlineStatusFilter
                status={statusFilter}
                onStatusChange={setStatusFilter}
              />
            )}
          </View>
        )}
        <SkeletonList count={5} />
      </ScrollView>
    );
  }

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id.toString()}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
      onScroll={handleScroll}
      scrollEventThrottle={200}
      refreshControl={
        <RefreshControl
          refreshing={false}
          onRefresh={refetch}
          tintColor="#2563EB"
        />
      }
      ListHeaderComponent={ListHeaderContent}
      ListEmptyComponent={<EmptyState tab={tabKey} />}
      ListFooterComponent={
        isFetchingMore ? (
          <View style={styles.loadMoreIndicator}>
            <ActivityIndicator color="#2563EB" size="small" />
            <Text style={styles.loadMoreText}>Loading more...</Text>
          </View>
        ) : hasMore ? null : items.length > 0 ? (
          <Text style={styles.endOfListText}>All records loaded</Text>
        ) : null
      }
      renderItem={({ item }) => (
        <CashAdvanceCard item={item} onPress={onCardPress} />
      )}
    />
  );
}

// ─── Hidden preloader — mounts all non-active tabs invisibly ─────────────────
// This ensures counts are fetched for every tab immediately on screen load,
// not just when the user taps the tab.

function HiddenTabPreloader({
  activeTab,
  onTabCount,
}: {
  activeTab: string;
  onTabCount: (key: string, count: number) => void;
}) {
  return (
    <>
      {TABS.filter((t) => t.key !== activeTab && t.key !== "drafts").map(
        (tab) => (
          <View key={tab.key} style={{ display: "none" }}>
            <TabListPreloader tabKey={tab.key} onTabCount={onTabCount} />
          </View>
        ),
      )}
      {/* Drafts preloader */}
      {activeTab !== "drafts" && (
        <View style={{ display: "none" }}>
          <DraftsPreloader onTabCount={onTabCount} />
        </View>
      )}
    </>
  );
}

function TabListPreloader({
  tabKey,
  onTabCount,
}: {
  tabKey: string;
  onTabCount: (key: string, count: number) => void;
}) {
  const tabDef = TABS.find((t) => t.key === tabKey)!;
  const effectiveStatus = tabDef.statusFilter ?? "all";

  const { total } = useCashAdvanceList({
    search: "",
    cash_advance_status: effectiveStatus,
    tabKey,
  });

  useEffect(() => {
    if (total !== undefined) {
      onTabCount(tabKey, total);
    }
  }, [total]);

  return null;
}

function DraftsPreloader({
  onTabCount,
}: {
  onTabCount: (key: string, count: number) => void;
}) {
  const { data } = useGetCashAdvanceDraftQuery();

  useEffect(() => {
    if (!data) return;
    const drafts: CashAdvanceData[] = Array.isArray(data?.data)
      ? (data!.data as any)
      : ((data?.data as any)?.data ?? []);
    const total = (data?.data as any)?.total ?? drafts.length;
    onTabCount("drafts", total);
  }, [data]);

  return null;
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function Request() {
  const [user, setUser] = useState<any>(null);
  // ✅ Start on "pending" (first tab in new order)
  const [activeTab, setActiveTab] = useState("pending");
  const [tabCounts, setTabCounts] = useState<Record<string, number>>({});

  // ── Notification API — seeds tab counts before any tab is visited ──────
  const { data: notifData, isLoading: notifLoading } = useGetNotificationQuery({
    per_page: 1,
    page: 1,
  });

  // Seed counts immediately from notification API on first load
  useEffect(() => {
    if (!notifData?.data) return;
    const d = notifData.data as any;
    setTabCounts((prev) => ({
      // Only seed if we don't have a more accurate count from the actual list yet
      requests: prev.requests ?? d.cash_advance_all_request_count ?? 0,
      pending: prev.pending ?? d.cash_advance_request_for_approval_count ?? 0,
      drafts: prev.drafts ?? d.cash_advance_draft_count ?? 0,
    }));
  }, [notifData]);

  // ── Detail modal ────────────────────────────────────────────────
  const [detailVisible, setDetailVisible] = useState(false);
  const [fetchSingle, { data: singleData, isFetching: isSingleLoading }] =
    useLazyGetSingleCashAdvanceQuery();

  // ── Create modal (new request / draft edit) ──────────────────────
  const [createVisible, setCreateVisible] = useState(false);
  const [editingDraft, setEditingDraft] = useState<CashAdvanceData | null>(
    null,
  );

  // ── Update modal (edit / cancel a for_approval request) ─────────
  const [updateVisible, setUpdateVisible] = useState(false);
  const [updatingItem, setUpdatingItem] = useState<CashAdvanceData | null>(
    null,
  );

  useEffect(() => {
    const loadUser = async () => {
      const stored = await AsyncStorage.getItem("user");
      if (stored) setUser(JSON.parse(stored));
    };
    loadUser();
  }, []);

  // ── Card press → show detail ─────────────────────────────────────
  const handleCardPress = useCallback((item: CashAdvanceData) => {
    setDetailVisible(true);
    fetchSingle(item.id);
  }, []);

  const handleTabPress = useCallback((key: string) => {
    setActiveTab(key);
  }, []);

  // ✅ handleTabCount now only updates if the new value is more accurate
  // (actual total from list API always wins over the notif API seed)
  const handleTabCount = useCallback((key: string, count: number) => {
    setTabCounts((prev) =>
      prev[key] === count ? prev : { ...prev, [key]: count },
    );
  }, []);

  // ── Create modal helpers ─────────────────────────────────────────
  const openCreateModal = () => {
    setEditingDraft(null);
    setCreateVisible(true);
  };

  const openDraftForEdit = useCallback((draft: CashAdvanceData) => {
    setEditingDraft(draft);
    setCreateVisible(true);
  }, []);

  const handleCreateModalClose = () => {
    setCreateVisible(false);
    setEditingDraft(null);
  };

  // ── Update modal helpers ─────────────────────────────────────────
  const openUpdateModal = useCallback((item: CashAdvanceData) => {
    if (item.status !== "for_approval") return;
    setDetailVisible(false);
    setTimeout(() => {
      setUpdatingItem(item);
      setUpdateVisible(true);
    }, 300);
  }, []);

  const handleUpdateModalClose = () => {
    setUpdateVisible(false);
    setUpdatingItem(null);
  };

  const handleUpdateModalSuccess = () => {
    setUpdateVisible(false);
    setUpdatingItem(null);
    if (updatingItem) fetchSingle(updatingItem.id);
  };

  //notifications
  const { id: notifId } = useLocalSearchParams<{ id?: string }>();

  // Add this useEffect after your existing useEffects:
  useEffect(() => {
    if (!notifId) return;
    setDetailVisible(true);
    fetchSingle(Number(notifId));
  }, [notifId]);

  if (!user) {
    return (
      <View style={styles.bootLoader}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.bootLoaderText}>Loading...</Text>
      </View>
    );
  }

  return (
    <>
      <View style={styles.screen}>
        {/* ── App Header ──────────────────────────────────────────── */}
        <View style={styles.appHeader}>
          <View>
            <Text style={styles.appHeaderGreeting}>
              Hello, {user.first_name} 👋
            </Text>
            <Text style={styles.appHeaderTitle}>Cash Advance</Text>
          </View>
          <TouchableOpacity
            style={styles.newBtn}
            onPress={openCreateModal}
            activeOpacity={0.8}
          >
            <Text style={styles.newBtnText}>+ New</Text>
          </TouchableOpacity>
        </View>

        {/* ── Tabs ────────────────────────────────────────────────── */}
        <TabBar
          activeTab={activeTab}
          onTabPress={handleTabPress}
          counts={tabCounts}
          countsLoading={notifLoading}
        />

        {/* ── Hidden preloaders — fetch all tab counts in background ── */}
        <HiddenTabPreloader activeTab={activeTab} onTabCount={handleTabCount} />

        {/* ── Content ─────────────────────────────────────────────── */}
        <View style={{ flex: 1 }}>
          {activeTab === "drafts" ? (
            <DraftsList
              key="drafts"
              onEditDraft={openDraftForEdit}
              onTabCount={handleTabCount}
            />
          ) : (
            <TabList
              key={activeTab}
              tabKey={activeTab}
              onCardPress={handleCardPress}
              onTabCount={handleTabCount}
            />
          )}
        </View>

        {/* ── Detail Modal ─────────────────────────────────────────── */}
        <DetailModal
          visible={detailVisible}
          item={singleData?.data ?? null}
          isLoading={isSingleLoading}
          onClose={() => setDetailVisible(false)}
          onCancelled={() => setDetailVisible(false)}
          onEdit={openUpdateModal}
        />

        {/* ── Create / Edit Draft Modal ────────────────────────────── */}
        <CreateFormModal
          visible={createVisible}
          onClose={handleCreateModalClose}
          onCreated={handleCreateModalClose}
          draftId={editingDraft?.id}
          initialValues={
            editingDraft
              ? {
                  date_of_actual_use: editingDraft.date_of_actual_use ?? "",
                  specific_purpose: editingDraft.specific_purpose ?? "",
                  ca_approvers_id: editingDraft.ca_approvers_id,
                  particulars: (editingDraft.particulars ?? []).map((p) => ({
                    particular: p.particular,
                    explanation: p.explanation ?? "",
                    estimated_amount: p.estimated_amount,
                  })),
                }
              : undefined
          }
        />

        {/* ── Update Modal (edit / cancel for_approval requests) ───── */}
        {updatingItem && (
          <UpdateFormModal
            visible={updateVisible}
            onClose={handleUpdateModalClose}
            onUpdated={handleUpdateModalSuccess}
            item={updatingItem}
          />
        )}
      </View>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F8FAFC" },
  bootLoader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  bootLoaderText: { fontSize: 14, color: "#64748B" },

  appHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 16,
    backgroundColor: "#1E3A5F",
  },
  appHeaderGreeting: {
    fontSize: 13,
    color: "#93C5FD",
    fontWeight: "500",
    marginBottom: 2,
  },
  appHeaderTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },
  newBtn: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 22,
  },
  newBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },

  tabBarWrapper: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  tabBarContainer: { flexDirection: "row" },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 4,
  },
  tabIcon: { fontSize: 13, opacity: 0.5 },
  tabIconActive: { opacity: 1 },
  tabLabel: { fontSize: 12, fontWeight: "700", color: "#94A3B8" },
  tabLabelActive: { color: "#1E3A5F" },

  // Skeleton pill shown while notification API loads
  tabCountSkeleton: {
    width: 24,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#E2E8F0",
    opacity: 0.6,
  },

  tabCountBadge: {
    backgroundColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
    minWidth: 20,
    alignItems: "center",
  },
  tabCountBadgeActive: { backgroundColor: "#DBEAFE" },
  tabCountText: { fontSize: 10, fontWeight: "800", color: "#64748B" },
  tabCountTextActive: { color: "#1D4ED8" },
  tabIndicator: { height: 3, backgroundColor: "#2563EB", borderRadius: 2 },

  inlineSearchContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 14,
    overflow: "hidden",
  },

  filterChipsRow: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 2,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  filterChipActive: { backgroundColor: "#1E3A5F", borderColor: "#1E3A5F" },
  filterChipText: { fontSize: 12, fontWeight: "600", color: "#64748B" },
  filterChipTextActive: { color: "#FFFFFF" },

  listContent: { padding: 16, paddingBottom: 40 },

  loadMoreIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 8,
  },
  loadMoreText: { fontSize: 13, color: "#64748B", fontWeight: "500" },
  endOfListText: {
    textAlign: "center",
    paddingVertical: 16,
    fontSize: 12,
    color: "#CBD5E1",
    fontWeight: "600",
  },

  // Drafts tab
  draftsHeader: { marginBottom: 14, gap: 2 },
  draftsHeaderText: { fontSize: 15, fontWeight: "800", color: "#1E293B" },
  draftsHeaderSub: { fontSize: 12, color: "#94A3B8" },

  draftCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    elevation: 2,
    shadowColor: "#1E3A5F",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    gap: 10,
  },
  draftCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  draftBadgeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  draftBadge: {
    backgroundColor: "#F1F5F9",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  draftBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#64748B",
    letterSpacing: 0.5,
  },
  draftId: { fontSize: 12, fontWeight: "700", color: "#94A3B8" },
  draftDate: { fontSize: 11, color: "#CBD5E1", fontWeight: "600" },
  draftPurpose: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    lineHeight: 22,
  },
  draftMeta: {
    flexDirection: "row",
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    padding: 12,
  },
  draftMetaItem: { flex: 1 },
  draftMetaLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    marginBottom: 3,
  },
  draftMetaValue: { fontSize: 13, fontWeight: "800", color: "#1E293B" },
  draftMetaDivider: {
    width: 1,
    backgroundColor: "#E2E8F0",
    marginHorizontal: 10,
  },
  draftActions: { flexDirection: "row", gap: 8 },
  draftActionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  draftDeleteBtn: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  draftDeleteText: { fontSize: 13, fontWeight: "700", color: "#DC2626" },
  draftEditBtn: { backgroundColor: "#1E3A5F" },
  draftEditText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },

  // Delete draft confirm modal
  confirmOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  confirmContainer: {
    width: "100%",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 8,
  },
  confirmDescription: { fontSize: 14, color: "#64748B", marginBottom: 16 },
  confirmActions: { flexDirection: "row", gap: 10 },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
  },
  secondaryBtnText: { fontWeight: "600", color: "#475569" },
  primaryDangerBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#DC2626",
    alignItems: "center",
  },
  primaryDangerBtnText: { fontWeight: "700", color: "#FFF" },
  deleteIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FEF2F2",
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  deleteIcon: { fontSize: 28 },
  disabledBtn: { opacity: 0.6 },
});
