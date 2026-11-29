import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';

interface Props {
  children: React.ReactNode;
}

export function HorizontalChipScroller({ children }: Props) {
  const scrollRef = useRef<ScrollView>(null);
  const scrollXRef = useRef(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [scrollX, setScrollX] = useState(0);

  const canScrollLeft = scrollX > 4;
  const canScrollRight =
    contentWidth > containerWidth + 4 &&
    scrollX + containerWidth < contentWidth - 4;

  const scrollByOffset = (delta: number) => {
    const maxScroll = Math.max(0, contentWidth - containerWidth);
    const nextX = Math.max(0, Math.min(maxScroll, scrollXRef.current + delta));
    scrollXRef.current = nextX;
    setScrollX(nextX);
    scrollRef.current?.scrollTo({ x: nextX, animated: true });
  };

  const webWheelProps: any =
    Platform.OS === 'web'
      ? {
          onWheel: (e: any) => {
            if (contentWidth <= containerWidth) return;
            const delta =
              Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
            if (delta !== 0) {
              e.preventDefault?.();
              const maxScroll = Math.max(0, contentWidth - containerWidth);
              const nextX = Math.max(
                0,
                Math.min(maxScroll, scrollXRef.current + delta)
              );
              scrollXRef.current = nextX;
              setScrollX(nextX);
              scrollRef.current?.scrollTo({ x: nextX, animated: false });
            }
          },
        }
      : {};

  useEffect(() => {
    scrollXRef.current = scrollX;
  }, [scrollX]);

  return (
    <View style={styles.wrapper} {...webWheelProps}>
      {Platform.OS === 'web' && canScrollLeft && (
        <Pressable
          onPress={() => scrollByOffset(-160)}
          accessibilityLabel="Scroll wallets left"
          style={[styles.navArrowBtn, styles.leftArrow]}
        >
          <ChevronLeft size={16} color="#FFF8F0" />
        </Pressable>
      )}

      <ScrollView
        ref={scrollRef}
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={Platform.OS === 'web'}
        onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
        onContentSizeChange={(w) => setContentWidth(w)}
        onScroll={(e) => {
          const x = e.nativeEvent.contentOffset.x;
          scrollXRef.current = x;
          setScrollX(x);
        }}
        scrollEventThrottle={16}
        contentContainerStyle={styles.scrollContent}
      >
        {children}
      </ScrollView>

      {Platform.OS === 'web' && canScrollRight && (
        <Pressable
          onPress={() => scrollByOffset(160)}
          accessibilityLabel="Scroll wallets right"
          style={[styles.navArrowBtn, styles.rightArrow]}
        >
          <ChevronRight size={16} color="#FFF8F0" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingRight: 16,
  },
  navArrowBtn: {
    position: 'absolute',
    zIndex: 10,
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: '#392F5A',
    borderWidth: 1.5,
    borderColor: '#F4D06F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leftArrow: {
    left: 2,
  },
  rightArrow: {
    right: 2,
  },
});