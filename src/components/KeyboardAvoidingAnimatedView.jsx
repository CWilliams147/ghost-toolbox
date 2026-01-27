import React from "react";
import { KeyboardAvoidingView, Platform } from "react-native";

/**
 * Native version (iOS/Android): also kept simple.
 *
 * This app previously used an animated/reanimated-based wrapper, but that
 * caused the project to fail to bundle on web (and sometimes in dev) due to
 * module interop issues.
 *
 * If you want the animated behavior back later, we can re-introduce it using a
 * safe, platform-split implementation.
 */
export default function KeyboardAvoidingAnimatedView({
  children,
  behavior,
  keyboardVerticalOffset = 0,
  style,
  contentContainerStyle,
  enabled = true,
  onLayout,
  ...props
}) {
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
