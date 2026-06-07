import { StyleSheet, Text, TextInput, View } from "react-native";

export function InlineSearchBar({
  search,
  onSearchChange,
  placeholder,
}: {
  search: string;
  onSearchChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <View style={styles.searchInputWrapper}>
      <Text style={styles.searchIcon}>🔍</Text>
      <TextInput
        value={search}
        onChangeText={onSearchChange}
        placeholder={placeholder ?? "Search..."}
        placeholderTextColor="#CBD5E1"
        style={styles.searchInput}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  searchInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchIcon: { fontSize: 14 },
  searchInput: { flex: 1, fontSize: 14, color: "#0F172A", padding: 0 },
});
