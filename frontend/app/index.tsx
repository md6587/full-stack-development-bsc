import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import { Ionicons } from '@expo/vector-icons';
import PhotoViewer from '../components/PhotoViewer';

const { width } = Dimensions.get('window');
const ITEM_SIZE = (width - 6) / 3; // 3 photos per row with 2px spacing

interface Photo {
  id: string;
  uri: string;
  base64?: string;
  timestamp: number;
}

export default function Gallery() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadPhotos();
    requestPermissions();
  }, []);

  const requestPermissions = async () => {
    const cameraRoll = await MediaLibrary.requestPermissionsAsync();
    const camera = await ImagePicker.requestCameraPermissionsAsync();
    
    if (cameraRoll.status !== 'granted') {
      Alert.alert('Permission needed', 'We need access to your photo library to show your photos.');
    }
    if (camera.status !== 'granted') {
      Alert.alert('Permission needed', 'We need camera access to take new photos.');
    }
  };

  const loadPhotos = async () => {
    try {
      setLoading(true);
      
      // Load sample photos first
      const samplePhotos: Photo[] = [
        {
          id: 'sample1',
          uri: 'https://picsum.photos/400/400?random=1',
          timestamp: Date.now() - 86400000,
        },
        {
          id: 'sample2', 
          uri: 'https://picsum.photos/400/400?random=2',
          timestamp: Date.now() - 172800000,
        },
        {
          id: 'sample3',
          uri: 'https://picsum.photos/400/400?random=3',
          timestamp: Date.now() - 259200000,
        },
        {
          id: 'sample4',
          uri: 'https://picsum.photos/400/400?random=4', 
          timestamp: Date.now() - 345600000,
        },
        {
          id: 'sample5',
          uri: 'https://picsum.photos/400/400?random=5',
          timestamp: Date.now() - 432000000,
        },
        {
          id: 'sample6',
          uri: 'https://picsum.photos/400/400?random=6',
          timestamp: Date.now() - 518400000,
        },
      ];
      
      // Try to load from backend
      const response = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/photos`);
      if (response.ok) {
        const backendPhotos = await response.json();
        setPhotos([...backendPhotos, ...samplePhotos]);
      } else {
        setPhotos(samplePhotos);
      }
    } catch (error) {
      console.log('Error loading photos:', error);
      // Show sample photos as fallback
      setPhotos([
        {
          id: 'sample1',
          uri: 'https://picsum.photos/400/400?random=1',
          timestamp: Date.now() - 86400000,
        },
        {
          id: 'sample2',
          uri: 'https://picsum.photos/400/400?random=2', 
          timestamp: Date.now() - 172800000,
        },
        {
          id: 'sample3',
          uri: 'https://picsum.photos/400/400?random=3',
          timestamp: Date.now() - 259200000,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const takePhoto = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        setUploading(true);
        const asset = result.assets[0];
        
        const newPhoto: Photo = {
          id: Date.now().toString(),
          uri: asset.uri,
          base64: asset.base64,
          timestamp: Date.now(),
        };

        // Save to backend
        try {
          await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/photos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              base64Data: `data:image/jpeg;base64,${asset.base64}`,
              title: `Photo_${Date.now()}`,
            }),
          });
        } catch (error) {
          console.log('Error saving to backend:', error);
        }

        setPhotos(prev => [newPhoto, ...prev]);
        setUploading(false);
      }
    } catch (error) {
      console.log('Error taking photo:', error);
      setUploading(false);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    }
  };

  const pickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        setUploading(true);
        const asset = result.assets[0];
        
        const newPhoto: Photo = {
          id: Date.now().toString(),
          uri: asset.uri,
          base64: asset.base64,
          timestamp: Date.now(),
        };

        // Save to backend
        try {
          await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/photos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              base64Data: `data:image/jpeg;base64,${asset.base64}`,
              title: `Photo_${Date.now()}`,
            }),
          });
        } catch (error) {
          console.log('Error saving to backend:', error);
        }

        setPhotos(prev => [newPhoto, ...prev]);
        setUploading(false);
      }
    } catch (error) {
      console.log('Error picking photo:', error);
      setUploading(false);
      Alert.alert('Error', 'Failed to pick photo. Please try again.');
    }
  };

  const showImagePicker = () => {
    Alert.alert(
      'Add Photo',
      'Choose an option',
      [
        { text: 'Camera', onPress: takePhoto },
        { text: 'Photo Library', onPress: pickPhoto },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const renderPhoto = ({ item }: { item: Photo }) => (
    <TouchableOpacity
      style={styles.photoContainer}
      onPress={() => setSelectedPhoto(item)}
      activeOpacity={0.8}
    >
      <Image
        source={{ uri: item.uri }}
        style={styles.photo}
        contentFit="cover"
        placeholder="https://via.placeholder.com/400x400/f0f0f0/999999?text=Loading"
        transition={200}
      />
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading Photos...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Photos</Text>
        <TouchableOpacity 
          style={styles.addButton} 
          onPress={showImagePicker}
          disabled={uploading}
        >
          {uploading ? (
            <ActivityIndicator size="small" color="#007AFF" />
          ) : (
            <Ionicons name="add" size={24} color="#007AFF" />
          )}
        </TouchableOpacity>
      </View>

      {/* Photo Grid */}
      <View style={styles.gridContainer}>
        <FlashList
          data={photos}
          renderItem={renderPhoto}
          numColumns={3}
          estimatedItemSize={ITEM_SIZE}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
        />
      </View>

      {/* Photo Viewer Modal */}
      {selectedPhoto && (
        <PhotoViewer
          photos={photos}
          initialIndex={photos.findIndex(p => p.id === selectedPhoto.id)}
          visible={true}
          onClose={() => setSelectedPhoto(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    marginTop: 16,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: '#333',
  },
  title: {
    color: '#fff',
    fontSize: 28,
    fontWeight: 'bold',
  },
  addButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 22,
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
  },
  gridContainer: {
    flex: 1,
  },
  gridContent: {
    padding: 2,
  },
  photoContainer: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    margin: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
});