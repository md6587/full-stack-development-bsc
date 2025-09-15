import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  StatusBar,
  Share,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import {
  PinchGestureHandler,
  PanGestureHandler,
  TapGestureHandler,
  State,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedGestureHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

interface Photo {
  id: string;
  uri: string;
  base64?: string;
  timestamp: number;
}

interface PhotoViewerProps {
  photos: Photo[];
  initialIndex: number;
  visible: boolean;
  onClose: () => void;
}

const PhotoViewer: React.FC<PhotoViewerProps> = ({
  photos,
  initialIndex,
  visible,
  onClose,
}) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const flashListRef = useRef<FlashList<Photo>>(null);
  
  // Animation values for zoom and pan
  const scale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedScale = useSharedValue(1);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  if (!visible) return null;

  const resetZoom = () => {
    'worklet';
    scale.value = withSpring(1);
    translateX.value = withSpring(0);
    translateY.value = withSpring(0);
    savedScale.value = 1;
    savedTranslateX.value = 0;
    savedTranslateY.value = 0;
  };

  const pinchHandler = useAnimatedGestureHandler({
    onStart: (_, context: any) => {
      context.startScale = savedScale.value;
    },
    onActive: (event, context) => {
      const newScale = context.startScale * event.scale;
      if (newScale >= 0.5 && newScale <= 5) {
        scale.value = newScale;
      }
    },
    onEnd: () => {
      savedScale.value = scale.value;
      if (scale.value < 1) {
        scale.value = withSpring(1);
        savedScale.value = 1;
      }
    },
  });

  const panHandler = useAnimatedGestureHandler({
    onStart: (_, context: any) => {
      context.startX = savedTranslateX.value;
      context.startY = savedTranslateY.value;
    },
    onActive: (event, context) => {
      translateX.value = context.startX + event.translationX;
      translateY.value = context.startY + event.translationY;
    },
    onEnd: () => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    },
  });

  const doubleTapHandler = useAnimatedGestureHandler({
    onActive: () => {
      if (scale.value > 1) {
        runOnJS(resetZoom)();
      } else {
        scale.value = withSpring(2);
        savedScale.value = 2;
      }
    },
  });

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { scale: scale.value },
      ],
    };
  });

  const sharePhoto = async () => {
    try {
      const currentPhoto = photos[currentIndex];
      if (currentPhoto?.uri) {
        await Share.share({
          url: currentPhoto.uri,
          message: 'Check out this photo!',
        });
      }
    } catch (error) {
      console.log('Error sharing photo:', error);
      Alert.alert('Error', 'Failed to share photo');
    }
  };

  const deletePhoto = () => {
    Alert.alert(
      'Delete Photo',
      'Are you sure you want to delete this photo?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            // Handle delete logic here
            Alert.alert('Info', 'Delete functionality not implemented yet');
          },
        },
      ]
    );
  };

  const renderPhoto = ({ item, index }: { item: Photo; index: number }) => (
    <View style={styles.photoContainer}>
      <GestureHandlerRootView style={styles.gestureContainer}>
        <PanGestureHandler onGestureEvent={panHandler} enabled={savedScale.value > 1}>
          <Animated.View style={styles.panContainer}>
            <PinchGestureHandler onGestureEvent={pinchHandler}>
              <Animated.View style={styles.pinchContainer}>
                <TapGestureHandler numberOfTaps={2} onGestureEvent={doubleTapHandler}>
                  <Animated.View style={styles.tapContainer}>
                    <Animated.Image
                      source={{ uri: item.uri }}
                      style={[styles.fullPhoto, animatedStyle]}
                      contentFit="contain"
                    />
                  </Animated.View>
                </TapGestureHandler>
              </Animated.View>
            </PinchGestureHandler>
          </Animated.View>
        </PanGestureHandler>
      </GestureHandlerRootView>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      
      {/* Header */}
      <SafeAreaView style={styles.header}>
        <TouchableOpacity style={styles.headerButton} onPress={onClose}>
          <Ionicons name="close" size={24} color="#fff" />
        </TouchableOpacity>
        
        <Text style={styles.counter}>
          {currentIndex + 1} of {photos.length}
        </Text>
        
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.headerButton} onPress={sharePhoto}>
            <Ionicons name="share-outline" size={24} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerButton} onPress={deletePhoto}>
            <Ionicons name="trash-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Photo Viewer */}
      <View style={styles.photoViewer}>
        <FlashList
          ref={flashListRef}
          data={photos}
          renderItem={renderPhoto}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={initialIndex}
          estimatedItemSize={screenWidth}
          keyExtractor={(item) => item.id}
          onMomentumScrollEnd={(event) => {
            const index = Math.round(event.nativeEvent.contentOffset.x / screenWidth);
            setCurrentIndex(index);
            resetZoom();
          }}
        />
      </View>

      {/* Bottom Actions */}
      <SafeAreaView style={styles.bottomActions}>
        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="heart-outline" size={28} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="download-outline" size={28} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="create-outline" size={28} color="#fff" />
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000',
    zIndex: 1000,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1001,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  headerButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 22,
  },
  counter: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  headerActions: {
    flexDirection: 'row',
  },
  photoViewer: {
    flex: 1,
  },
  photoContainer: {
    width: screenWidth,
    height: screenHeight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gestureContainer: {
    flex: 1,
    width: '100%',
  },
  panContainer: {
    flex: 1,
  },
  pinchContainer: {
    flex: 1,
  },
  tapContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullPhoto: {
    width: screenWidth,
    height: screenHeight * 0.8,
  },
  bottomActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingVertical: 20,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 1001,
  },
  actionButton: {
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 25,
  },
});

export default PhotoViewer;