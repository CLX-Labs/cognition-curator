import React, { useState } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { MAX_DECK_IMAGE_LENGTH } from '@recollect/contracts';
import { motifArt } from './art';
import { fonts, radius } from './brand';
import { coverFor, type Cover, type CoverSource } from './covers';
import { descenderRoom, fitPoster } from './poster-type';
import { Text } from './text';
import { createStyles } from './theme';

export type CoverDeck = CoverSource & { imageDataUrl?: string | null };

const decorative = {
  pointerEvents: 'none',
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/** The drawing alone, on whatever colour is behind it. Always 100:60. */
export function CoverArt({
  cover,
  width,
  style,
}: {
  cover: Cover;
  width: number;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const height = width * 0.6;
  const layers: { mark: ImageSourcePropType; detail?: ImageSourcePropType } | null =
    cover.motif && motifArt[cover.motif];
  if (!layers)
    return (
      <View {...decorative} style={[{ width, height, alignItems: 'center' }, style]}>
        <View
          style={[
            styles.emoji,
            {
              width: height,
              height,
              borderRadius: height / 2,
              backgroundColor: cover.palette.deep,
            },
          ]}
        >
          <Text
            allowFontScaling={false}
            style={{ fontSize: Math.round(height * 0.56), lineHeight: Math.round(height * 0.7) }}
          >
            {cover.emoji}
          </Text>
        </View>
      </View>
    );
  return (
    <View {...decorative} style={[{ width, height }, style]}>
      <Image
        source={layers.mark}
        accessible={false}
        style={[styles.layer, { width, height, tintColor: cover.palette.mark }]}
      />
      {layers.detail !== undefined && (
        <Image
          source={layers.detail}
          accessible={false}
          style={[styles.layer, { width, height, tintColor: cover.palette.detail }]}
        />
      )}
    </View>
  );
}

/** A usable photo, or null when it is missing, malformed, remote or fails to decode. */
export function useDeckPhoto(imageDataUrl: string | null | undefined) {
  const [failed, setFailed] = useState<string | null>(null);
  const photo =
    typeof imageDataUrl === 'string' &&
    imageDataUrl.startsWith('data:image/jpeg;base64,') &&
    imageDataUrl.length <= MAX_DECK_IMAGE_LENGTH &&
    imageDataUrl !== failed
      ? imageDataUrl
      : null;
  return { photo, onError: () => setFailed(photo) };
}

/** A hairline that keeps deep covers apart from a dark page. Invisible in light. */
export function CoverEdge() {
  const styles = useStyles();
  return <View {...decorative} style={[StyleSheet.absoluteFill, styles.edge]} />;
}

/**
 * A deck's poster. Decorative: the row or button around it names the deck.
 * Below 72 points wide the title is dropped and the drawing stands alone.
 */
export function DeckCover({
  deck,
  width,
  height,
}: {
  deck: CoverDeck;
  width: number;
  height?: number;
}) {
  const styles = useStyles();
  const { photo, onError } = useDeckPhoto(deck.imageDataUrl);
  const cover = coverFor(deck);
  const titled = width >= 72;
  const tall = height ?? Math.round(width * (titled ? 1.32 : 1.2));
  const pad = titled ? Math.round(4 + width * 0.056) : Math.round(width * 0.12);
  const inner = width - pad * 2;
  const artHeight = photo ? Math.round(tall * 0.52) : Math.round(inner * 0.6);
  const box = { width: inner, height: tall - artHeight - pad * (photo ? 1.6 : 2.4) };
  const name = deck.name.trim();
  const title = fitPoster(name, box, { max: width * 0.24, min: Math.max(11, width * 0.1) });
  return (
    <View
      {...decorative}
      style={[
        styles.cover,
        {
          width,
          height: tall,
          backgroundColor: cover.palette.ground,
          justifyContent: titled ? 'space-between' : 'center',
        },
      ]}
    >
      {titled && (
        <View style={{ paddingHorizontal: pad, paddingTop: Math.round(pad * 0.9) }}>
          <Text
            // The cover is artwork at a fixed size; nearby text follows Dynamic Type.
            allowFontScaling={false}
            numberOfLines={title.lines}
            style={{
              fontFamily: fonts.poster,
              fontSize: title.size,
              lineHeight: title.lineHeight,
              ...descenderRoom(title.size),
              color: cover.palette.text,
            }}
          >
            {name}
          </Text>
        </View>
      )}
      {photo ? (
        <Image
          source={{ uri: photo }}
          accessible={false}
          resizeMode="cover"
          onError={onError}
          style={{ width, height: titled ? artHeight : tall }}
        />
      ) : (
        <CoverArt
          cover={cover}
          width={inner}
          style={{ marginHorizontal: pad, marginBottom: titled ? pad : 0 }}
        />
      )}
      <CoverEdge />
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  cover: { overflow: 'hidden', borderRadius: radius.cover, flexShrink: 0 },
  edge: { borderWidth: 1, borderRadius: radius.cover, borderColor: colors.coverEdge },
  layer: { position: 'absolute', left: 0, top: 0 },
  emoji: { alignItems: 'center', justifyContent: 'center' },
}));
