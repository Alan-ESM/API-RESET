import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { RootStackParamList } from '../App';
import { apiDetect, DetectionResponse } from '../services/api';
import { saveDetectionInteraction } from '../services/local_cache';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Scan'>;
};

const DENOMINATIONS = [500, 1000, 2000, 5000, 10000];
const PHOTO_GUIDE = [
  'Pose le billet a plat sur un fond sombre et uni.',
  'Cadre les 4 coins, sans doigts sur les bords.',
  'Utilise une lumiere douce, sans flash direct ni reflet.',
  'Approche le telephone jusqu a remplir la plus grande partie du cadre.',
];

export default function ScanScreen({ navigation }: Props) {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [galleryPermission, requestGalleryPermission] = ImagePicker.useMediaLibraryPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<DetectionResponse | null>(null);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [selectedBillValue, setSelectedBillValue] = useState<number | null>(1000);
  const [activeSource, setActiveSource] = useState<'camera' | 'gallery' | null>(null);
  const cameraRef = useRef<CameraView>(null);

  const qualityLabel = useMemo(() => {
    if (!result?.capture_feedback) {
      return null;
    }

    const score = result.capture_feedback.quality_score;
    if (score >= 0.75) return 'Capture propre';
    if (score >= 0.5) return 'Capture moyenne';
    return 'Capture a ameliorer';
  }, [result]);

  const ensureToken = async (): Promise<string | null> => {
    const token = await AsyncStorage.getItem('token');
    if (!token) {
      Alert.alert('Session expiree', 'Veuillez vous reconnecter.');
      navigation.replace('Login');
      return null;
    }

    return token;
  };

  const handleDetection = async (imageUri: string, source: 'camera' | 'gallery') => {
    const token = await ensureToken();
    if (!token) {
      return;
    }

    if (!selectedBillValue) {
      Alert.alert('Valeur requise', 'Choisis la valeur du billet avant de lancer l analyse.');
      return;
    }

    setScanning(true);
    setActiveSource(source);
    setResult(null);

    try {
      const response = await apiDetect(token, imageUri, selectedBillValue);
      setCapturedUri(imageUri);
      setResult(response);
      await saveDetectionInteraction(response);
    } catch (error: any) {
      Alert.alert('Analyse indisponible', error.message || "Erreur lors de l'analyse");
    } finally {
      setScanning(false);
    }
  };

  const handleCapture = async () => {
    if (!cameraRef.current || !cameraReady || scanning) {
      return;
    }

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.92,
        base64: false,
        skipProcessing: false,
      });

      if (!photo?.uri) {
        throw new Error('Capture echouee');
      }

      await handleDetection(photo.uri, 'camera');
    } catch (error: any) {
      Alert.alert('Camera', error.message || 'Impossible de prendre la photo.');
    }
  };

  const handlePickFromGallery = async () => {
    if (scanning) {
      return;
    }

    const currentPermission = galleryPermission?.granted
      ? galleryPermission
      : await requestGalleryPermission();
    if (!currentPermission?.granted) {
      Alert.alert('Galerie', 'Autorise la galerie pour televerser une image.');
      return;
    }

    try {
      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 10],
        quality: 1,
      });

      if (pickerResult.canceled || !pickerResult.assets?.[0]?.uri) {
        return;
      }

      await handleDetection(pickerResult.assets[0].uri, 'gallery');
    } catch (error: any) {
      Alert.alert('Galerie', error.message || 'Impossible de televerser cette image.');
    }
  };

  const handleReset = () => {
    setResult(null);
    setCapturedUri(null);
    setActiveSource(null);
  };

  if (!cameraPermission) {
    return (
      <View style={styles.centeredScreen}>
        <ActivityIndicator color="#49dcb1" size="large" />
      </View>
    );
  }

  if (!cameraPermission.granted) {
    return (
      <View style={styles.centeredScreen}>
        <View style={styles.permissionCard}>
          <Text style={styles.permissionTitle}>Acces camera requis</Text>
          <Text style={styles.permissionText}>
            Autorise la camera pour scanner un billet, ou utilise la galerie si tu as deja une photo nette.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={requestCameraPermission}>
            <Text style={styles.primaryButtonText}>Autoriser la camera</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryButton} onPress={handlePickFromGallery}>
            <Text style={styles.secondaryButtonText}>Televerser depuis la galerie</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (result) {
    const captureFeedback = result.capture_feedback;

    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.resultScrollContent}>
        <View style={[styles.heroCard, result.is_authentic ? styles.heroCardOk : styles.heroCardFail]}>
          <Text style={styles.heroLabel}>{result.is_authentic ? 'Billet coherent' : 'Verification manuelle conseillee'}</Text>
          <Text style={styles.heroVerdict}>{result.verdict}</Text>
          <Text style={styles.heroPercent}>{result.confidence_percent}</Text>
          <Text style={styles.heroMeta}>
            {result.bill_info.value ? `${result.bill_info.value} XAF` : 'Valeur non renseignee'}
            {'  '}|{'  '}
            {activeSource === 'gallery' ? 'Source: galerie' : 'Source: camera'}
          </Text>
        </View>

        {capturedUri ? <Image source={{ uri: capturedUri }} style={styles.previewImage} /> : null}

        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Lecture de la capture</Text>
          <View style={styles.qualityRow}>
            <Text style={styles.qualityLabel}>{qualityLabel}</Text>
            <Text style={styles.qualityValue}>{Math.round(captureFeedback.quality_score * 100)} / 100</Text>
          </View>
          <Text style={styles.panelHint}>
            Nettete: {captureFeedback.focus_score.toFixed(0)} | Contraste: {captureFeedback.contrast_score.toFixed(0)} | Couverture: {Math.round(captureFeedback.coverage_ratio * 100)}%
          </Text>
        </View>

        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Scores par couche</Text>
          <ScoreRow label="Geometrie" score={result.analysis_details.opencv.score} />
          <ScoreRow label="Texture" score={result.analysis_details.cnn.score} />
          <ScoreRow label="Colorimetrie" score={result.analysis_details.color.score} />
        </View>

        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Conseils pour la prochaine photo</Text>
          {captureFeedback.tips.map((tip, index) => (
            <Text key={`${tip}-${index}`} style={styles.tipLine}>
              - {tip}
            </Text>
          ))}
        </View>

        {result.rejection_reason ? (
          <View style={styles.warningPanel}>
            <Text style={styles.warningTitle}>Pourquoi le scan a doute</Text>
            <Text style={styles.warningText}>{result.rejection_reason}</Text>
          </View>
        ) : null}

        <Text style={styles.processingText}>Temps de traitement: {result.processing_time_ms.toFixed(1)} ms</Text>

        <TouchableOpacity style={styles.primaryButton} onPress={handleReset}>
          <Text style={styles.primaryButtonText}>Nouveau scan</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton} onPress={handlePickFromGallery}>
          <Text style={styles.secondaryButtonText}>Analyser une image de la galerie</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.ghostButton} onPress={() => navigation.navigate('History')}>
          <Text style={styles.ghostButtonText}>Voir l historique</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.topSection}>
        <View style={styles.heroHeader}>
          <Text style={styles.topTitle}>Analyse de billet</Text>
          <Text style={styles.topSubtitle}>
            Cadre le billet entier, bien a plat, puis lance le scan ou televerse une photo.
          </Text>
        </View>

        <CameraView
          ref={cameraRef}
          style={styles.camera}
          facing="back"
          onCameraReady={() => setCameraReady(true)}
        >
          <View style={styles.cameraOverlay}>
            <View style={styles.frame} />
            <Text style={styles.frameHint}>Le billet doit remplir la plus grande partie du cadre.</Text>
          </View>
        </CameraView>
      </View>

      <ScrollView style={styles.bottomSection} contentContainerStyle={styles.bottomContent}>
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Valeur du billet</Text>
          <View style={styles.selectorRow}>
            {DENOMINATIONS.map((value) => {
              const selected = value === selectedBillValue;
              return (
                <TouchableOpacity
                  key={value}
                  style={[styles.chip, selected && styles.chipSelected]}
                  onPress={() => setSelectedBillValue(value)}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{value} XAF</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Comment prendre une bonne photo</Text>
          {PHOTO_GUIDE.map((tip) => (
            <Text key={tip} style={styles.tipLine}>
              - {tip}
            </Text>
          ))}
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.galleryButton} onPress={handlePickFromGallery} disabled={scanning}>
            <Text style={styles.galleryButtonText}>Televerser</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.captureButton, (!cameraReady || scanning) && styles.disabledButton]}
            onPress={handleCapture}
            disabled={!cameraReady || scanning}
          >
            {scanning ? (
              <ActivityIndicator color="#07131f" size="large" />
            ) : (
              <Text style={styles.captureButtonText}>Scanner maintenant</Text>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.ghostButton} onPress={() => navigation.navigate('History')}>
          <Text style={styles.ghostButtonText}>Consulter l historique</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function ScoreRow({ label, score }: { label: string; score: number }) {
  const percent = Math.round(score * 100);
  const barColor = score >= 0.75 ? '#49dcb1' : score >= 0.45 ? '#f4c95d' : '#ff7b72';

  return (
    <View style={scoreStyles.row}>
      <View style={scoreStyles.rowHeader}>
        <Text style={scoreStyles.label}>{label}</Text>
        <Text style={[scoreStyles.value, { color: barColor }]}>{percent}%</Text>
      </View>
      <View style={scoreStyles.barTrack}>
        <View style={[scoreStyles.barFill, { width: `${percent}%`, backgroundColor: barColor }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#07131f',
  },
  centeredScreen: {
    flex: 1,
    backgroundColor: '#07131f',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  permissionCard: {
    width: '100%',
    backgroundColor: '#102132',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#1e3850',
  },
  permissionTitle: {
    color: '#f5fbff',
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 10,
  },
  permissionText: {
    color: '#9fb4c7',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 20,
  },
  topSection: {
    paddingHorizontal: 18,
    paddingTop: 18,
  },
  heroHeader: {
    marginBottom: 14,
  },
  topTitle: {
    color: '#f5fbff',
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 8,
  },
  topSubtitle: {
    color: '#9fb4c7',
    lineHeight: 21,
  },
  camera: {
    height: 280,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  cameraOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(3, 9, 15, 0.25)',
  },
  frame: {
    width: 300,
    height: 176,
    borderWidth: 3,
    borderColor: '#49dcb1',
    borderRadius: 24,
    backgroundColor: 'rgba(4, 20, 30, 0.18)',
  },
  frameHint: {
    color: '#d7eef2',
    marginTop: 14,
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  bottomSection: {
    flex: 1,
  },
  bottomContent: {
    padding: 18,
    gap: 16,
    paddingBottom: 28,
  },
  resultScrollContent: {
    padding: 18,
    gap: 16,
    paddingBottom: 28,
  },
  heroCard: {
    borderRadius: 28,
    padding: 22,
    borderWidth: 1,
  },
  heroCardOk: {
    backgroundColor: '#0f2c26',
    borderColor: '#49dcb1',
  },
  heroCardFail: {
    backgroundColor: '#331b20',
    borderColor: '#ff7b72',
  },
  heroLabel: {
    color: '#d7eef2',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    fontSize: 11,
    marginBottom: 10,
  },
  heroVerdict: {
    color: '#f5fbff',
    fontSize: 30,
    fontWeight: '800',
    marginBottom: 8,
  },
  heroPercent: {
    color: '#cde3f2',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  heroMeta: {
    color: '#a7bfd2',
    fontSize: 13,
  },
  previewImage: {
    width: '100%',
    height: 230,
    borderRadius: 24,
    resizeMode: 'cover',
  },
  panel: {
    backgroundColor: '#102132',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1b3447',
  },
  panelTitle: {
    color: '#f5fbff',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 12,
  },
  panelHint: {
    color: '#8eabc1',
    fontSize: 13,
    lineHeight: 20,
  },
  qualityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  qualityLabel: {
    color: '#d7eef2',
    fontSize: 15,
    fontWeight: '700',
  },
  qualityValue: {
    color: '#49dcb1',
    fontSize: 14,
    fontWeight: '700',
  },
  tipLine: {
    color: '#d3e2ee',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 6,
  },
  warningPanel: {
    backgroundColor: '#392718',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#f4c95d',
  },
  warningTitle: {
    color: '#f4c95d',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  warningText: {
    color: '#f7e6bd',
    lineHeight: 22,
  },
  processingText: {
    color: '#7d96a8',
    textAlign: 'center',
    fontSize: 13,
  },
  selectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#29506d',
    backgroundColor: '#0a1927',
  },
  chipSelected: {
    backgroundColor: '#49dcb1',
    borderColor: '#49dcb1',
  },
  chipText: {
    color: '#d3e2ee',
    fontWeight: '700',
    fontSize: 13,
  },
  chipTextSelected: {
    color: '#07131f',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  captureButton: {
    flex: 1.3,
    backgroundColor: '#49dcb1',
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureButtonText: {
    color: '#07131f',
    fontSize: 15,
    fontWeight: '800',
  },
  galleryButton: {
    flex: 1,
    backgroundColor: '#173149',
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#2c587b',
  },
  galleryButtonText: {
    color: '#f5fbff',
    fontSize: 14,
    fontWeight: '700',
  },
  primaryButton: {
    backgroundColor: '#49dcb1',
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#07131f',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryButton: {
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2c587b',
    backgroundColor: '#12304a',
    marginTop: 12,
  },
  secondaryButtonText: {
    color: '#f5fbff',
    fontSize: 15,
    fontWeight: '700',
  },
  ghostButton: {
    borderRadius: 18,
    paddingVertical: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#24445d',
    backgroundColor: 'transparent',
  },
  ghostButtonText: {
    color: '#a9c0d2',
    fontWeight: '700',
    fontSize: 14,
  },
  disabledButton: {
    opacity: 0.55,
  },
});

const scoreStyles = StyleSheet.create({
  row: {
    marginBottom: 14,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 7,
  },
  label: {
    color: '#d7eef2',
    fontSize: 14,
    fontWeight: '600',
  },
  value: {
    fontSize: 13,
    fontWeight: '700',
  },
  barTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: '#173149',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
});
