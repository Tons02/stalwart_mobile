import { useGetNotificationQuery } from "@/redux/slices/notification";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../context/AuthContext";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const DRAWER_WIDTH = SCREEN_WIDTH * 0.82;

// ─── Badge key type — maps menu items to notification counts ─────────────────
type BadgeKey =
  | "requestForApproval" // cash_advance_all_request_count
  | "forApproval"; // cash_advance_for_approval_coun

type MenuItem = {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  section: string;
  route?: string;
  badgeKey?: BadgeKey; // ← new optional field
};

const MENU_ITEMS: MenuItem[] = [
  {
    label: "Home",
    icon: "home-outline",
    section: "Home",
    route: "/(tabs)",
  },
  // Cash Advance
  {
    label: "Request Cash Advance",
    icon: "cash-outline",
    section: "Cash Advance",
    route: "/(cashAdvance)",
    badgeKey: "requestForApproval", // total requests made by this user
  },
  {
    label: "Cash Advance Approver",
    icon: "checkmark-circle-outline",
    section: "Cash Advance",
    route: "/(cashAdvance)/approver",
    badgeKey: "forApproval", // items waiting for this user to approve
  },
  // Approver
  { label: "Approve Request", icon: "thumbs-up-outline", section: "Approver" },
  { label: "Approve History", icon: "time-outline", section: "Approver" },
  // Liquidation
  {
    label: "Request Liquidation",
    icon: "document-text-outline",
    section: "Liquidation",
  },
  {
    label: "Liquidation Approver",
    icon: "clipboard-outline",
    section: "Liquidation",
  },
  // Reimbursement
  {
    label: "Request Reimbursement",
    icon: "receipt-outline",
    section: "Reimbursement",
    route: "/(reimbursement)/approver",
  },
  {
    label: "Reimbursement Approver",
    icon: "shield-checkmark-outline",
    section: "Reimbursement",
  },
  // Account
  { label: "Change Password", icon: "key-outline", section: "Account" },
];

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function AppDrawer({ visible, onClose }: Props) {
  const { logout } = useAuth();
  const [user, setUser] = useState<any>(null);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const itemAnims = useRef(MENU_ITEMS.map(() => new Animated.Value(0))).current;

  // Confirmation modal animations
  const confirmScaleAnim = useRef(new Animated.Value(0.85)).current;
  const confirmOpacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loadUser = async () => {
      const storedUser = await AsyncStorage.getItem("user");
      if (storedUser) setUser(JSON.parse(storedUser));
    };
    loadUser();
  }, []);

  // ── Notification counts ───────────────────────────────────────────────────
  const { data: notifData } = useGetNotificationQuery({ per_page: 1, page: 1 });

  const badgeCounts: Record<BadgeKey, number> = {
    requestForApproval:
      (notifData?.data as any)?.cash_advance_request_for_approval_count ?? 0,
    forApproval: (notifData?.data as any)?.cash_advance_for_approval_count ?? 0,
  };

  useEffect(() => {
    if (visible) {
      // Reset item animations
      itemAnims.forEach((anim) => anim.setValue(0));

      // Slide in drawer + backdrop
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          tension: 65,
          friction: 11,
        }),
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Stagger menu items
        Animated.stagger(
          45,
          itemAnims.map((anim) =>
            Animated.spring(anim, {
              toValue: 1,
              useNativeDriver: true,
              tension: 80,
              friction: 10,
            }),
          ),
        ).start();
      });
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -DRAWER_WIDTH,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const handleClose = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -DRAWER_WIDTH,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(backdropAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => onClose());
  };

  const showLogoutConfirm = () => {
    setConfirmVisible(true);
    confirmScaleAnim.setValue(0.85);
    confirmOpacityAnim.setValue(0);
    Animated.parallel([
      Animated.spring(confirmScaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 120,
        friction: 8,
      }),
      Animated.timing(confirmOpacityAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const hideLogoutConfirm = () => {
    Animated.parallel([
      Animated.spring(confirmScaleAnim, {
        toValue: 0.85,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.timing(confirmOpacityAnim, {
        toValue: 0,
        duration: 50,
        useNativeDriver: true,
      }),
    ]).start(() => setConfirmVisible(false));
  };

  const handleLogout = () => {
    hideLogoutConfirm();
    setTimeout(() => {
      handleClose();
      setTimeout(() => logout(), 100);
    }, 100);
  };

  // Group items by section
  const sections = MENU_ITEMS.reduce<Record<string, MenuItem[]>>(
    (acc, item) => {
      if (!acc[item.section]) acc[item.section] = [];
      acc[item.section].push(item);
      return acc;
    },
    {},
  );

  let itemIndex = 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      {/* Backdrop */}
      <Animated.View
        style={[styles.backdrop, { opacity: backdropAnim }]}
        pointerEvents={visible ? "auto" : "none"}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
      </Animated.View>

      {/* Drawer Panel */}
      <Animated.View
        style={[styles.drawer, { transform: [{ translateX: slideAnim }] }]}
      >
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          {/* Avatar */}
          <View style={styles.avatarWrapper}>
            <View style={styles.avatar}>
              <Text style={styles.avatarInitials}>
                {user
                  ? `${user.first_name?.[0] ?? ""}${user.last_name?.[0] ?? ""}`
                  : "??"}
              </Text>
            </View>
            <View style={styles.onlineDot} />
          </View>

          <View style={styles.profileInfo}>
            <Text style={styles.profileName} numberOfLines={1}>
              {user ? `${user.first_name} ${user.last_name}` : "Loading..."}
            </Text>
            <Text style={styles.profileId} numberOfLines={1}>
              {user ? `${user.prefix_id}-${user.id_no}` : ""}
            </Text>
          </View>
          <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
            <Ionicons name="close" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* Employee Info Card */}
        {user && (
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Ionicons name="business-outline" size={14} color="#15803d" />
              <Text style={styles.infoText} numberOfLines={1}>
                {user.one_charging?.name ?? "—"}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Ionicons name="git-branch-outline" size={14} color="#15803d" />
              <Text style={styles.infoText} numberOfLines={1}>
                {user.pcf_branch?.name ?? "—"}
              </Text>
            </View>
          </View>
        )}

        {/* Divider */}
        <View style={styles.divider} />

        {/* Menu Sections */}
        <Animated.ScrollView
          style={styles.menuScroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {Object.entries(sections).map(([section, items]) => (
            <View key={section} style={styles.section}>
              <Text style={styles.sectionLabel}>{section}</Text>
              {items.map((item) => {
                const anim = itemAnims[itemIndex++];
                const badgeCount = item.badgeKey
                  ? badgeCounts[item.badgeKey]
                  : 0;

                return (
                  <Animated.View
                    key={item.label}
                    style={{
                      opacity: anim,
                      transform: [
                        {
                          translateX: anim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [-20, 0],
                          }),
                        },
                      ],
                    }}
                  >
                    <TouchableOpacity
                      style={styles.menuItem}
                      activeOpacity={0.7}
                      onPress={() => {
                        handleClose();
                        if (item.route) {
                          setTimeout(() => {
                            router.push(item.route as any);
                          }, 250);
                        }
                      }}
                    >
                      <View style={styles.menuIconWrap}>
                        <Ionicons name={item.icon} size={18} color="#15803d" />
                      </View>

                      <Text style={styles.menuLabel}>{item.label}</Text>

                      {/* ── Badge (only shown when count > 0) ───────── */}
                      {badgeCount > 0 ? (
                        <View style={styles.menuBadge}>
                          <Text style={styles.menuBadgeText}>
                            {badgeCount > 99 ? "99+" : badgeCount}
                          </Text>
                        </View>
                      ) : (
                        <Ionicons
                          name="chevron-forward"
                          size={14}
                          color="#D1D5DB"
                        />
                      )}
                    </TouchableOpacity>
                  </Animated.View>
                );
              })}
            </View>
          ))}

          <View style={{ height: 16 }} />
        </Animated.ScrollView>

        {/* Footer - Logout */}
        <View style={styles.footer}>
          <View style={styles.footerDivider} />
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={showLogoutConfirm}
            activeOpacity={0.8}
          >
            <Ionicons name="log-out-outline" size={20} color="#DC2626" />
            <Text style={styles.logoutText}>Log out</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* Logout Confirmation Modal */}
      <Modal
        visible={confirmVisible}
        transparent
        animationType="none"
        onRequestClose={hideLogoutConfirm}
      >
        <Animated.View style={styles.confirmBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={hideLogoutConfirm}
          />
          <Animated.View
            style={[
              styles.confirmCard,
              {
                opacity: confirmOpacityAnim,
                transform: [{ scale: confirmScaleAnim }],
              },
            ]}
          >
            {/* Icon */}
            <View style={styles.confirmIconWrap}>
              <Ionicons name="log-out-outline" size={28} color="#DC2626" />
            </View>

            <Text style={styles.confirmTitle}>Log out?</Text>
            <Text style={styles.confirmMessage}>
              Are you sure you want to log out of your account?
            </Text>

            {/* Buttons */}
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={hideLogoutConfirm}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmLogoutBtn}
                onPress={handleLogout}
                activeOpacity={0.8}
              >
                <Ionicons name="log-out-outline" size={16} color="#fff" />
                <Text style={styles.confirmLogoutText}>Yes, log out</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </Animated.View>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  drawer: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 12,
    flexDirection: "column",
  },

  // Profile header
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 56,
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
  },
  avatarWrapper: {
    position: "relative",
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#15803d",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  onlineDot: {
    position: "absolute",
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#22C55E",
    borderWidth: 2,
    borderColor: "#fff",
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    letterSpacing: -0.2,
  },
  profileId: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
    fontWeight: "500",
  },

  // Bell with unread badge in header
  bellWrapper: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  bellBadge: {
    position: "absolute",
    top: -2,
    right: -4,
    backgroundColor: "#ef4444",
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  bellBadgeText: {
    fontSize: 9,
    color: "#fff",
    fontWeight: "700",
  },

  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },

  // Info card
  infoCard: {
    marginHorizontal: 20,
    backgroundColor: "#F0FDF4",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoText: {
    fontSize: 12,
    color: "#166534",
    fontWeight: "500",
    flex: 1,
  },

  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginHorizontal: 0,
    marginTop: 16,
  },

  // Menu
  menuScroll: {
    flex: 1,
  },
  section: {
    paddingTop: 20,
    paddingHorizontal: 16,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#9CA3AF",
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginBottom: 6,
    marginLeft: 4,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 12,
    marginBottom: 2,
  },
  menuIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: "#F0FDF4",
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: {
    flex: 1,
    fontSize: 14,
    color: "#1F2937",
    fontWeight: "500",
  },

  // Menu item badge (replaces chevron when count > 0)
  menuBadge: {
    backgroundColor: "#15803d",
    borderRadius: 10,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  menuBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#fff",
  },

  // Footer
  footer: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  footerDivider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginBottom: 12,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  logoutText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#DC2626",
  },

  // Confirmation modal
  confirmBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  confirmCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingTop: 28,
    paddingBottom: 24,
    paddingHorizontal: 24,
    width: "100%",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 16,
  },
  confirmIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  confirmMessage: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },
  confirmActions: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
  cancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  confirmLogoutBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
  },
  confirmLogoutText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#fff",
  },
});
