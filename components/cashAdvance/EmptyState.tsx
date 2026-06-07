import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface Props {
  tab: "pending" | "requests" | "drafts";
}

export function EmptyState({ tab }: Props) {
  const messages = {
    pending: {
      icon: "⏳",
      title: "No pending requests",
      sub: "All caught up!",
    },
    requests: {
      icon: "📋",
      title: "No requests found",
      sub: "Submitted cash advance requests will appear here.",
    },
    drafts: {
      icon: "📝",
      title: "No drafts saved",
      sub: "Tap 'Save Draft' in the form to save for later.",
    },
  };
  const m = messages[tab];
  return (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyIcon}>{m.icon}</Text>
      <Text style={styles.emptyTitle}>{m.title}</Text>
      <Text style={styles.emptySub}>{m.sub}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 72,
    paddingHorizontal: 40,
    gap: 8,
  },
  emptyIcon: { fontSize: 52, marginBottom: 8 },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E293B",
    textAlign: "center",
  },
  emptySub: {
    fontSize: 14,
    color: "#94A3B8",
    textAlign: "center",
    lineHeight: 21,
  },
});
