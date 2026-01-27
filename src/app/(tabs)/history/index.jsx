import { View, Text, ScrollView, Pressable, StyleSheet, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { impactAsync, ImpactFeedbackStyle } from "expo-haptics";
import { useState, useEffect, useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import Screen from "../../../components/Screen";
import EmptyState from "../../../components/EmptyState";
import {
  getLocalSessions,
  deleteLocalSession,
} from "../../../utils/localStore";
import { getLocalSettings } from "../../../utils/localStore";

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hapticEnabled, setHapticEnabled] = useState(true);
  const [playingSessionId, setPlayingSessionId] = useState(null);

  const player = useAudioPlayer();
  const playbackStatus = useAudioPlayerStatus(player);

  const fetchSessions = useCallback(async () => {
    try {
      const local = await getLocalSessions();
      setSessions(local);
    } catch (error) {
      console.error("Error fetching sessions:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Refetch when user navigates to this tab so new sessions appear after saving
  useFocusEffect(
    useCallback(() => {
      fetchSessions();
    }, [fetchSessions])
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      const settings = await getLocalSettings();
      if (!mounted) {
        return;
      }
      setHapticEnabled(settings.hapticEnabled ?? true);
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const handleSessionPress = (session) => {
    if (hapticEnabled) {
      impactAsync(ImpactFeedbackStyle.Light);
    }
    console.log("Session details:", session);
  };

  // When playback ends, clear playing session
  useEffect(() => {
    if (playbackStatus?.didJustFinish && playingSessionId) {
      setPlayingSessionId(null);
    }
  }, [playbackStatus?.didJustFinish, playingSessionId]);

  const handlePlaySessionAudio = useCallback(
    (session) => {
      const uri = session.media?.audio_uri;
      if (!uri || Platform.OS === "web") return;
      if (hapticEnabled) impactAsync(ImpactFeedbackStyle.Light);

      if (playingSessionId === session.id) {
        if (playbackStatus?.playing) player.pause();
        else player.play();
        return;
      }
      setPlayingSessionId(session.id);
      player.replace(uri);
      // Boost playback for quiet EVP recordings (volume can exceed 1 on some platforms)
      try {
        player.volume = 2.0;
      } catch (_) {}
      player.play();
    },
    [playingSessionId, playbackStatus?.playing, player, hapticEnabled]
  );

  const handleDeleteSession = async (sessionId) => {
    if (hapticEnabled) {
      impactAsync(ImpactFeedbackStyle.Medium);
    }

    const result = await deleteLocalSession(sessionId);
    if (result.ok) {
      if (playingSessionId === sessionId) {
        player.pause();
        setPlayingSessionId(null);
      }
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  return (
    <Screen backgroundColor="#000000">
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.contentContainer,
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {!loading && sessions.length === 0 ? (
          <EmptyState
            icon="time-outline"
            title="No Investigations Yet"
            description="Your investigation history is stored locally on your iPhone once you complete your first session"
            steps={[
              "Go to the Investigation tab",
              "Start recording",
              "Stop when finished to save locally",
            ]}
          />
        ) : (
          <>
            {/* Header Info */}
            <View style={styles.headerInfo}>
              <Text style={styles.title}>Investigation History</Text>
              <Text style={styles.subtitle}>
                {sessions.length}{" "}
                {sessions.length === 1 ? "session" : "sessions"} recorded
              </Text>
            </View>

            {/* Sessions List */}
            <View style={styles.sessionsList}>
              {sessions.map((session) => {
                const timestamp = session.timestamp || session.created_at;
                const maxEmf = session.max_emf ?? 0;
                const anomalyCount = session.anomaly_count ?? 0;
                const gpsSamples = Array.isArray(session.gps_samples)
                  ? session.gps_samples.length
                  : 0;

                const media = session.media || {};
                const hasAudio = Boolean(media.audio_uri);
                const photoUris = Array.isArray(media.photo_uris)
                  ? media.photo_uris
                  : [];
                const photoCount = photoUris.length;

                return (
                  <Pressable
                    key={session.id}
                    style={styles.sessionCard}
                    onPress={() => handleSessionPress(session)}
                  >
                    <View style={styles.sessionCardContent}>
                      <View style={styles.sessionHeader}>
                        <View style={styles.sessionIcon}>
                          <Ionicons name="radio" size={24} color="#798B71" />
                        </View>
                        <View style={styles.sessionInfo}>
                          <Text style={styles.sessionDate}>
                            {formatDate(timestamp)}
                          </Text>
                          <Text style={styles.sessionTime}>
                            {formatTime(timestamp)}
                          </Text>
                        </View>
                        <Pressable
                          style={styles.deleteButton}
                          onPress={() => handleDeleteSession(session.id)}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={20}
                            color="#E67A7A"
                          />
                        </Pressable>
                      </View>

                      <View style={styles.sessionDivider} />

                      <View style={styles.sessionStats}>
                        <View style={styles.statItem}>
                          <Ionicons
                            name="time-outline"
                            size={16}
                            color="#798B71"
                          />
                          <Text style={styles.statLabel}>Duration</Text>
                          <Text style={styles.statValue}>
                            {formatDuration(session.duration)}
                          </Text>
                        </View>
                        <View style={styles.statItem}>
                          <Ionicons
                            name="warning-outline"
                            size={16}
                            color="#798B71"
                          />
                          <Text style={styles.statLabel}>Anomalies</Text>
                          <Text style={styles.statValue}>{anomalyCount}</Text>
                        </View>
                        <View style={styles.statItem}>
                          <Ionicons
                            name="pulse-outline"
                            size={16}
                            color="#798B71"
                          />
                          <Text style={styles.statLabel}>Max EMF</Text>
                          <Text style={styles.statValue}>
                            {parseFloat(maxEmf).toFixed(1)} mG
                          </Text>
                        </View>
                      </View>

                      {session.location && (
                        <View style={styles.locationContainer}>
                          <Ionicons name="location" size={14} color="#6B6B6B" />
                          <Text style={styles.locationText}>
                            {session.location}
                          </Text>
                        </View>
                      )}

                      {gpsSamples > 0 && (
                        <View style={styles.locationContainer}>
                          <Ionicons name="navigate" size={14} color="#6B6B6B" />
                          <Text style={styles.locationText}>
                            {gpsSamples} GPS samples
                          </Text>
                        </View>
                      )}

                      {hasAudio && (
                        <View style={styles.audioRow}>
                          <Ionicons name="mic" size={14} color="#6B6B6B" />
                          <Text style={styles.locationText}>
                            Audio recorded
                          </Text>
                          <Pressable
                            style={[
                              styles.playButton,
                              playingSessionId === session.id &&
                                playbackStatus?.playing &&
                                styles.playButtonActive,
                            ]}
                            onPress={(e) => {
                              e?.stopPropagation?.();
                              handlePlaySessionAudio(session);
                            }}
                          >
                            <Ionicons
                              name={
                                playingSessionId === session.id &&
                                playbackStatus?.playing
                                  ? "pause"
                                  : "play"
                              }
                              size={18}
                              color="#FFFFFF"
                            />
                          </Pressable>
                        </View>
                      )}

                      {photoCount > 0 && (
                        <View style={styles.locationContainer}>
                          <Ionicons name="camera" size={14} color="#6B6B6B" />
                          <Text style={styles.locationText}>
                            {photoCount} photo{photoCount === 1 ? "" : "s"}
                          </Text>
                        </View>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 20,
  },
  headerInfo: {
    marginBottom: 24,
  },
  title: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 28,
    color: "#FFFFFF",
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 14,
    color: "#A0A0A0",
  },
  sessionsList: {
    gap: 12,
  },
  sessionCard: {
    backgroundColor: "#1B1B1B",
    borderRadius: 16,
    overflow: "hidden",
  },
  sessionCardContent: {
    padding: 16,
  },
  sessionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  sessionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#0A0A0A",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  sessionInfo: {
    flex: 1,
  },
  sessionDate: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 16,
    color: "#FFFFFF",
  },
  sessionTime: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 12,
    color: "#A0A0A0",
    marginTop: 2,
  },
  deleteButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#2A2A2A",
    justifyContent: "center",
    alignItems: "center",
  },
  sessionDivider: {
    height: 1,
    backgroundColor: "#2A2A2A",
    marginBottom: 16,
  },
  sessionStats: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  statItem: {
    flex: 1,
    alignItems: "center",
  },
  statLabel: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 10,
    color: "#A0A0A0",
    marginTop: 4,
    marginBottom: 2,
  },
  statValue: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 14,
    color: "#FFFFFF",
  },
  locationContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#2A2A2A",
  },
  audioRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#2A2A2A",
  },
  playButton: {
    marginLeft: "auto",
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#798B71",
    justifyContent: "center",
    alignItems: "center",
  },
  playButtonActive: {
    backgroundColor: "#6B7D63",
  },
  locationText: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 12,
    color: "#6B6B6B",
  },
});
