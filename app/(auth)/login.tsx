import { yupResolver } from "@hookform/resolvers/yup";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useAuth } from "../../context/AuthContext";
import { useLoginMutation } from "../../redux/slices/apiSlice";
import { useAppTheme } from "../../theme/themeProvider";
import { LoginFormData, loginSchema } from "../../validations/authValidation";

const { height } = Dimensions.get("window");

export default function LoginScreen() {
  const { login } = useAuth();
  const theme = useAppTheme();
  const [loginApi, { isLoading }] = useLoginMutation();

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: yupResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  // ── Animations ──
  const logoOpacity = useSharedValue(0);
  const logoY = useSharedValue(-20);
  const formOpacity = useSharedValue(0);
  const formY = useSharedValue(40);
  const footerOpacity = useSharedValue(0);

  useEffect(() => {
    logoOpacity.value = withTiming(1, {
      duration: 600,
      easing: Easing.out(Easing.quad),
    });
    logoY.value = withTiming(0, {
      duration: 600,
      easing: Easing.out(Easing.quad),
    });
    formOpacity.value = withDelay(
      300,
      withTiming(1, { duration: 600, easing: Easing.out(Easing.quad) }),
    );
    formY.value = withDelay(
      300,
      withTiming(0, { duration: 600, easing: Easing.out(Easing.quad) }),
    );
    footerOpacity.value = withDelay(600, withTiming(1, { duration: 500 }));
  }, []);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ translateY: logoY.value }],
  }));
  const formStyle = useAnimatedStyle(() => ({
    opacity: formOpacity.value,
    transform: [{ translateY: formY.value }],
  }));
  const footerStyle = useAnimatedStyle(() => ({
    opacity: footerOpacity.value,
  }));

  // ── Submit ──
  const onSubmit = async (data: LoginFormData) => {
    try {
      const result = await loginApi({
        username: data.username,
        password: data.password,
      }).unwrap();

      await login(result.token, result.data);

      console.log("Logged in user:", result.data);
    } catch (err: any) {
      console.log("← Error:", JSON.stringify(err, null, 2));

      setError("password", {
        message: err?.data?.message ?? "Invalid username or password.",
      });
    }
  };

  const s = styles(theme);

  return (
    <View style={s.wrapper}>
      <View style={s.bgTop} />
      <View style={s.bgBottom} />

      <KeyboardAvoidingView
        style={s.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Logo ── */}
          <Animated.View style={[s.logoSection, logoStyle]}>
            <View style={s.logoCircle}>
              <Image
                source={require("../../assets/images/stalwart_logo.png")}
                style={s.logo}
                resizeMode="contain"
              />
            </View>
            <Text style={s.brand}>STALWART</Text>
            <Text style={s.brandSub}></Text>
          </Animated.View>

          {/* ── Form Card ── */}
          <Animated.View style={[s.formCard, formStyle]}>
            <Text style={s.formTitle}>Fresh Morning</Text>
            <Text style={s.formSubtitle}>Sign in to continue</Text>

            {/* Username */}
            <View style={s.fieldGroup}>
              <Text style={s.label}>USERNAME</Text>
              <Controller
                control={control}
                name="username"
                render={({ field: { onChange, onBlur, value } }) => (
                  <View style={[s.inputWrap, errors.username && s.inputError]}>
                    <TextInput
                      style={s.input}
                      placeholder="Enter your username"
                      placeholderTextColor={theme.colors.textMuted}
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>
                )}
              />
              {errors.username && (
                <Text style={s.errorText}>{errors.username.message}</Text>
              )}
            </View>

            {/* Password */}
            <View style={s.fieldGroup}>
              <Text style={s.label}>PASSWORD</Text>
              <Controller
                control={control}
                name="password"
                render={({
                  field: { onChange, onBlur, value },
                  fieldState: { error },
                }) => (
                  <>
                    <View style={[s.inputWrap, error && s.inputError]}>
                      <TextInput
                        style={[s.input, { flex: 1 }]}
                        placeholder="••••••••"
                        placeholderTextColor={theme.colors.textMuted}
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        secureTextEntry
                      />
                    </View>
                    {error && <Text style={s.errorText}>{error.message}</Text>}
                  </>
                )}
              />
            </View>

            <TouchableOpacity style={s.forgotBtn}>
              <Text style={s.forgotText}>Forgot password?</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.button, isLoading && s.buttonDisabled]}
              onPress={handleSubmit(onSubmit)}
              disabled={isLoading}
              activeOpacity={0.85}
            >
              <Text style={s.buttonText}>
                {isLoading ? "Signing in..." : "Sign In"}
              </Text>
            </TouchableOpacity>
          </Animated.View>

          {/* ── Footer ── */}
          <Animated.View style={[s.footer, footerStyle]}>
            <Text style={s.poweredBy}>Powered by</Text>
            <View style={s.misRow}>
              <Image
                source={require("../../assets/images/MIS-LOGO.png")}
                style={s.misLogo}
                resizeMode="contain"
              />
              <Text style={s.misLabel}>MIS</Text>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    wrapper: { flex: 1 },
    bgTop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: height * 0.42,
      backgroundColor: theme.colors.primary,
    },
    bgBottom: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      height: height * 0.58,
      backgroundColor: theme.colors.background,
    },
    keyboardView: { flex: 1 },
    scroll: {
      flexGrow: 1,
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.xl,
    },
    logoSection: {
      alignItems: "center",
      paddingTop: height * 0.1,
      paddingBottom: theme.spacing.xl,
    },
    logoCircle: {
      width: 90,
      height: 90,
      borderRadius: 45,
      backgroundColor: "rgba(255,255,255,0.15)",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: theme.spacing.md,
      borderWidth: 2,
      borderColor: "rgba(255,255,255,0.3)",
    },
    logo: { width: 64, height: 64 },
    brand: {
      fontSize: theme.fontSize.xl,
      fontWeight: "800",
      color: "#FFFFFF",
      letterSpacing: 6,
    },
    brandSub: {
      fontSize: theme.fontSize.xs,
      color: "rgba(255,255,255,0.7)",
      marginTop: theme.spacing.xs,
      letterSpacing: 0.5,
    },
    formCard: {
      backgroundColor: theme.colors.card,
      borderRadius: 24,
      padding: theme.spacing.lg,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 24,
      elevation: 8,
      marginTop: -theme.spacing.lg,
    },
    formTitle: {
      fontSize: theme.fontSize.lg,
      fontWeight: "700",
      color: theme.colors.text,
      marginBottom: theme.spacing.xs,
    },
    formSubtitle: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.textMuted,
      marginBottom: theme.spacing.lg,
    },
    fieldGroup: { marginBottom: theme.spacing.md },
    label: {
      fontSize: 10,
      fontWeight: "700",
      color: theme.colors.textMuted,
      letterSpacing: 1.5,
      marginBottom: 6,
    },
    inputWrap: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderWidth: 1.5,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
    },
    inputError: {
      borderColor: theme.colors.danger,
      backgroundColor: "#FFF5F5",
    },
    input: {
      color: theme.colors.text,
      fontSize: theme.fontSize.md,
      paddingVertical: 14,
      flex: 1,
    },
    errorText: {
      color: theme.colors.danger,
      fontSize: theme.fontSize.xs,
      marginTop: 4,
      marginLeft: 2,
    },
    forgotBtn: {
      alignSelf: "flex-end",
      marginBottom: theme.spacing.lg,
    },
    forgotText: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.primary,
      fontWeight: "500",
    },
    button: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radius.md,
      paddingVertical: 16,
      alignItems: "center",
    },
    buttonDisabled: { opacity: 0.6 },
    buttonText: {
      color: "#FFFFFF",
      fontWeight: "700",
      fontSize: theme.fontSize.md,
      letterSpacing: 0.5,
    },
    footer: {
      alignItems: "center",
      marginTop: theme.spacing.xl,
    },
    poweredBy: {
      fontSize: 11,
      color: theme.colors.textMuted,
      marginBottom: theme.spacing.sm,
    },
    misRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    misLogo: { width: 28, height: 28 },
    misLabel: {
      fontSize: theme.fontSize.sm,
      fontWeight: "700",
      color: theme.colors.textMuted,
      letterSpacing: 2,
    },
  });
