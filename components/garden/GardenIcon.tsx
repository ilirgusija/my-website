import React from 'react';
import { Icon, Box } from '@chakra-ui/react';
import type { IconType } from 'react-icons';
import {
  LuBarChart3, LuBot, LuBox, LuBraces, LuBrainCircuit, LuCalendarDays,
  LuCode, LuCog, LuConstruction, LuDices, LuDonut, LuFilter, LuFunctionSquare,
  LuGauge, LuGitMerge, LuGrid, LuHash, LuHighlighter, LuImage, LuInfinity,
  LuInfo, LuLineChart, LuMusic, LuNetwork, LuOrbit, LuPi, LuRotate3D, LuShapes,
  LuShare2, LuSigma, LuSpline, LuUsers, LuVariable,
} from 'react-icons/lu';

/**
 * Icons in the vault come from seven icon packs plus emoji, in a mix of
 * outline and solid styles. To match the Feather icons used across the site,
 * every icon id in use is drawn with its nearest Lucide icon (Lucide is the
 * maintained fork of Feather). Ids not listed here fall back to the vault SVG,
 * recoloured and scaled normally.
 */
const ICON_MAP: Record<string, IconType> = {
  // Folder and note icons in use as of Dec 2026
  TiMath: LuSigma,
  TiMathXy: LuVariable,
  TiMathSymbols: LuPi,
  TiEngine: LuCog,
  TiGeometry: LuShapes,
  TiTopologyFull: LuShare2,
  TiDice: LuDices,
  FasDice: LuDices,
  TiFunction: LuFunctionSquare,
  TiCube: LuBox,
  TiArrowsJoin: LuGitMerge,
  IbNumbers: LuHash,
  IbGraphLineUp: LuLineChart,
  MaNounMarkovChain1340841: LuNetwork,
  MaNounLinearAlgebra4998468: LuGrid,
  MaConvexOptimization3: LuSpline,
  MaControl: LuGauge,
  RaRobotArm: LuBot,
  RiTeamLine: LuUsers,
  BoBxStats: LuBarChart3,
  // Lucide ids from Obsidian's own icon set
  LiOrbit: LuOrbit,
  LiCode: LuCode,
  LiBrainCircuit: LuBrainCircuit,
  LiInfinity: LuInfinity,
  LiBraces: LuBraces,
  LiImage: LuImage,
  LiFunnel: LuFilter,
  LiHighlighter: LuHighlighter,
  LiCalendarDays: LuCalendarDays,
  LiRotate3d: LuRotate3D,
  LiTorus: LuDonut,
  LiPiano: LuMusic,
};

/** Emoji icons, drawn as line icons instead of colour emoji. */
const EMOJI_MAP: Record<string, IconType> = {
  'ℹ': LuInfo,
  'ℹ️': LuInfo,
  '🤖': LuBot,
  '🚧': LuConstruction,
};

function lookup(name?: string, emoji?: string): IconType | undefined {
  return (name && ICON_MAP[name]) || (emoji && EMOJI_MAP[emoji]) || undefined;
}

export interface GardenIconData {
  icon?: string;
  iconSvg?: string;
  iconEmoji?: string;
}

/**
 * Drop the raw SVG when the icon is drawn from the map, so pages don't ship
 * kilobytes of unused markup per entry.
 */
export function slimIcon<T extends GardenIconData>(icon: T): T {
  if (!lookup(icon.icon, icon.iconEmoji)) return icon;
  const { iconSvg: _svg, ...rest } = icon;
  return rest as T;
}

interface GardenIconProps {
  /** Raw SVG string extracted from vault icon packs */
  svg?: string;
  /** Emoji icon string */
  emoji?: string;
  /** Icon identifier from the vault (e.g. TiMath, LiOrbit) */
  name?: string;
  size?: number;
}

export function GardenIcon({ svg, emoji, name, size = 16 }: GardenIconProps) {
  const Mapped = lookup(name, emoji);
  if (Mapped) {
    return <Icon as={Mapped} boxSize={`${size}px`} flexShrink={0} />;
  }

  // Unmapped vault SVG: keep its shape but match the site's line icons.
  if (svg) {
    const cleanSvg = svg
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/\s+on\w+="[^"]*"/gi, '');
    return (
      <Box
        as="span"
        display="inline-flex"
        alignItems="center"
        justifyContent="center"
        flexShrink={0}
        lineHeight={1}
        w={`${size}px`}
        h={`${size}px`}
        sx={{
          '& svg': {
            width: '100%',
            height: '100%',
            display: 'block',
          },
          // Take the surrounding text colour instead of the pack's own colours.
          '& svg [stroke]:not([stroke="none"])': { stroke: 'currentColor' },
          '& svg [fill]:not([fill="none"])': { fill: 'currentColor' },
        }}
        dangerouslySetInnerHTML={{ __html: cleanSvg }}
      />
    );
  }

  // Any other emoji: show it, but at the icon's size so rows stay aligned.
  if (emoji) {
    return (
      <Box as="span" fontSize={`${size}px`} lineHeight={1} flexShrink={0}>
        {emoji}
      </Box>
    );
  }

  return null;
}
