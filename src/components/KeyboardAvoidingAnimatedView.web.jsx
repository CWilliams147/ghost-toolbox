import React from "react";
import { KeyboardAvoidingView, Platform } from "react-native";

/**
 * Web version: keep it simple.
 *
 * The Anything dev server runs the Expo app on web too, and animated/native
 * keyboard helpers can cause bundling/runtime issues there.
 */
export default function KeyboardAvoidingAnimatedView({
  children,
  behavior = "padding",
  keyboardVerticalOffset = 0,
  style,
  contentContainerStyle,
  enabled = true,
  onLayout,
  ...props
}) {
  // On web, KeyboardAvoidingView is essentially a normal wrapper, which is fine.
  const resolvedBehavior =
    behavior || (Platform.OS === "ios" ? "padding" : "height");

  return (
    <KeyboardAvoidingView
      behavior={resolvedBehavior}
      keyboardVerticalOffset={keyboardVerticalOffset}
      style={style}
      contentContainerStyle={contentContainerStyle}
      enabled={enabled}
      onLayout={onLayout}
      {...props}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
