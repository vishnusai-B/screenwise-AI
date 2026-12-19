import React, { useState, useEffect, useEffectEvent, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Image,
  TouchableOpacity,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { AnalysisService } from '../services/analysisService';
import { colors } from '../constants/colors';
import { spacing, borderRadius, shadows } from '../constants/theme';
import { PrimaryButton, SecondaryButton } from '../components';
import { ScreenAnalysisData, SelectedImageMetadata } from '../types';
import { adaptAiDataToResult } from '../services/historyService';
import { startAnalysisAttempt } from '../utils/analysisAttempt';

type Feedback = { image: SelectedImageMetadata; attempt: number } & (
  | { kind: 'slow' }
  | { kind: 'error'; message: string }
);

export default function AnalyzingScreen() {
  const router = useRouter();
  const {
    selectedImage,
    setLatestAiAnalysis,
    setCurrentAnalysis,
  } = useApp();

  const [attempt, setAttempt] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const current = feedback?.image === selectedImage && feedback?.attempt === attempt ? feedback : null;
  const errorMessage = !selectedImage
    ? 'No screenshot selected. Please return and select an image.'
    : current?.kind === 'error' ? current.message : null;
  const slow = current?.kind === 'slow';
  const cancelRef = useRef<(() => void) | null>(null);
  const isAnalyzing = errorMessage === null;

  // Receiving a result can update context; that must not restart the request.
  const showResult = useEffectEvent((data: ScreenAnalysisData) => {
    const result = adaptAiDataToResult(`curr-${Date.now()}`, data, new Date().toISOString());
    setLatestAiAnalysis(data);
    setCurrentAnalysis(result);
    router.replace('/results');
  });

  useEffect(() => {
    if (!selectedImage) return;
    const key = { image: selectedImage, attempt };
    const cancel = startAnalysisAttempt({
      request: (signal) => AnalysisService.analyzeScreen(selectedImage, signal),
      onSlow: () => setFeedback({ ...key, kind: 'slow' }),
      onSuccess: showResult,
      onError: (err) => setFeedback({
        ...key,
        kind: 'error',
        message: err instanceof Error && err.message ? err.message : 'An unexpected error occurred during analysis.',
      }),
    });

    cancelRef.current = cancel;
    return () => {
      cancel();
      cancelRef.current = null;
    };
  }, [selectedImage, attempt]);

  const handleReturnToPreview = () => {
    cancelRef.current?.();
    router.replace('/preview');
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Decorative ambient gradients */}
      <View style={styles.ambientTop} />
      <View style={styles.ambientBottom} />

      <View style={styles.content}>
        {/* Animated Scanner Visual */}
        <View style={styles.scannerRingOuter}>
          <View style={styles.scannerRingInner}>
            {selectedImage ? (
              <Image
                source={{ uri: selectedImage.uri }}
                style={styles.thumbnail}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name="scan-outline" size={44} color={colors.accent} />
            )}
            <View style={styles.radarSweep}>
              {isAnalyzing ? (
                <ActivityIndicator size="large" color={colors.accent} />
              ) : (
                <Ionicons name="alert-circle" size={40} color={colors.error} />
              )}
            </View>
          </View>
        </View>

        {isAnalyzing ? (
          <>
            <Text style={styles.title}>Analyzing your screenshot</Text>
            <Text style={styles.stageText} accessibilityLiveRegion="polite">
              {slow ? 'Still waiting for a response.' : 'Waiting for a response.'}
            </Text>

            <View style={styles.stagesIndicatorCard}>
              <View style={styles.statusRow}>
                <Ionicons name="sparkles" size={16} color={colors.accent} style={{ marginRight: 8 }} />
                <Text style={styles.statusNotice}>
                  You can keep waiting or cancel to return to your screenshot.
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={handleReturnToPreview}
              accessibilityRole="button"
              activeOpacity={0.7}
              style={styles.cancelButton}
            >
              <Ionicons name="close-circle-outline" size={16} color={colors.textInverse} style={{ marginRight: 6 }} />
              <Text style={styles.cancelText}>Cancel Analysis</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.errorTitle}>Analysis Incomplete</Text>
            <Text style={styles.errorDescription}>{errorMessage}</Text>

            <View style={styles.buttonStack}>
              <PrimaryButton
                title="Retry Analysis"
                onPress={() => setAttempt((value) => value + 1)}
                icon="refresh"
                size="lg"
                style={{ marginBottom: spacing.md }}
              />

              <SecondaryButton
                title="Return to Preview"
                onPress={handleReturnToPreview}
                icon="arrow-back"
                variant="outline"
                size="md"
              />
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.primaryDark,
    paddingHorizontal: spacing.xl,
    justifyContent: 'center',
  },
  ambientTop: {
    position: 'absolute',
    top: -80,
    right: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(15, 82, 186, 0.25)',
  },
  ambientBottom: {
    position: 'absolute',
    bottom: -60,
    left: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(6, 182, 212, 0.15)',
  },
  content: {
    alignItems: 'center',
    width: '100%',
  },
  scannerRingOuter: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    borderColor: 'rgba(6, 182, 212, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
    backgroundColor: 'rgba(10, 37, 64, 0.6)',
    ...shadows.elevated,
  },
  scannerRingInner: {
    width: 110,
    height: 110,
    borderRadius: 55,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryDark,
  },
  thumbnail: {
    width: '100%',
    height: '100%',
    opacity: 0.45,
  },
  radarSweep: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10, 37, 64, 0.3)',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textInverse,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  stageText: {
    fontSize: 14,
    color: colors.accent,
    textAlign: 'center',
    marginBottom: spacing.xl,
    minHeight: 20,
    fontWeight: '500',
  },
  stagesIndicatorCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    width: '100%',
    marginBottom: spacing.lg,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusNotice: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: 18,
    flex: 1,
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.round,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginTop: spacing.sm,
  },
  cancelText: {
    fontSize: 13,
    color: colors.textInverse,
    fontWeight: '500',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textInverse,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  errorDescription: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.75)',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.xl,
    paddingHorizontal: spacing.md,
  },
  buttonStack: {
    width: '100%',
  },
});
