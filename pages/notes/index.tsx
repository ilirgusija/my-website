import {
  Box,
  Heading,
  Text,
  VStack,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  Collapse,
  Icon,
} from '@chakra-ui/react';
import { LuChevronRight, LuSearch } from 'react-icons/lu';
import { useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import Layout from '../../components/Layout';
import { NextSeo } from 'next-seo';
import type { NextPageWithLayout } from '../_app';
import { getGardenManifest, getGardenGraph, GardenManifest } from '../../lib/garden/index';
import type { Graph } from '../../lib/garden/build-graph';
import { ManifestEntry } from '../../lib/garden/slugify';
import { GardenIcon, slimIcon } from '../../components/garden/GardenIcon';
import { noteHref } from '../../lib/garden/paths';

// Only what the index renders; icons are shown on folder rows only.
type IndexEntry = Pick<ManifestEntry, 'slug' | 'folder' | 'originalTitle'>;
type IndexManifest = Omit<GardenManifest, 'entries'> & { entries: IndexEntry[] };

interface GardenIndexProps {
  manifest: IndexManifest | null;
  totalLinks: number;
}

interface TreeNode {
  name: string;
  path: string;
  icon?: string;
  iconSvg?: string;
  iconEmoji?: string;
  children: Map<string, TreeNode>;
  notes: IndexEntry[];
}

function buildTree(entries: IndexEntry[]): TreeNode {
  const root: TreeNode = { name: 'Notes', path: '', children: new Map(), notes: [] };

  for (const entry of entries) {
    const parts = entry.folder.split('/').filter(Boolean);
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!current.children.has(part)) {
        const childPath = parts.slice(0, i + 1).join('/');
        current.children.set(part, {
          name: part.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
          path: childPath,
          children: new Map(),
          notes: [],
        });
      }
      current = current.children.get(part)!;
    }

    current.notes.push(entry);
  }

  return root;
}

function TreeView({
  node,
  depth = 0,
  filter,
  expandedPaths,
  togglePath,
}: {
  node: TreeNode;
  depth?: number;
  filter: string;
  expandedPaths: Set<string>;
  togglePath: (path: string) => void;
}) {
  const filteredNotes = filter
    ? node.notes.filter(n => n.originalTitle.toLowerCase().includes(filter.toLowerCase()))
    : node.notes;

  const hasFilteredContent = filteredNotes.length > 0 ||
    [...node.children.values()].some(child => hasContent(child, filter));

  if (filter && !hasFilteredContent) return null;

  const isExpanded = filter !== '' || expandedPaths.has(node.path);

  return (
    <Box ml={depth > 0 ? 4 : 0}>
      {depth > 0 && (
        <HStack
          spacing={2}
          mt={depth === 1 ? 4 : 2}
          mb={1}
          cursor="pointer"
          onClick={() => togglePath(node.path)}
          color="text.primary"
          _hover={{ color: 'accent.link' }}
          role="button"
          aria-expanded={isExpanded}
        >
          <Icon
            as={LuChevronRight}
            boxSize="14px"
            color="text.muted"
            transform={isExpanded ? 'rotate(90deg)' : undefined}
            transition="transform 0.15s"
          />
          <Box color="text.muted" display="inline-flex">
            <GardenIcon svg={node.iconSvg} emoji={node.iconEmoji} name={node.icon} size={16} />
          </Box>
          <Text fontWeight="600" fontSize={depth === 1 ? 'md' : 'sm'}>
            {node.name}
          </Text>
          <Text fontSize="sm" color="text.muted">
            {countNotes(node)}
          </Text>
        </HStack>
      )}
      <Collapse in={depth === 0 || isExpanded} animateOpacity>
        {[...node.children.values()].map(child => (
          <TreeView
            key={child.path}
            node={child}
            depth={depth + 1}
            filter={filter}
            expandedPaths={expandedPaths}
            togglePath={togglePath}
          />
        ))}
        {filteredNotes.map(entry => (
          <Link key={entry.slug} href={noteHref(entry.slug)}>
            <HStack spacing={2} py={0.5} pl={depth > 0 ? 6 : 1}>
              <Text
                fontSize="sm"
                color="accent.link"
                _hover={{ textDecoration: 'underline', color: 'accent.linkHover' }}
                cursor="pointer"
              >
                {entry.originalTitle}
              </Text>
            </HStack>
          </Link>
        ))}
      </Collapse>
    </Box>
  );
}

function hasContent(node: TreeNode, filter: string): boolean {
  if (node.notes.some(n => n.originalTitle.toLowerCase().includes(filter.toLowerCase()))) return true;
  return [...node.children.values()].some(child => hasContent(child, filter));
}

function countNotes(node: TreeNode): number {
  let count = node.notes.length;
  for (const child of node.children.values()) {
    count += countNotes(child);
  }
  return count;
}

const GardenIndex: NextPageWithLayout<GardenIndexProps> = ({ manifest, totalLinks }) => {
  const [filter, setFilter] = useState('');
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());

  const togglePath = useCallback((path: string) => {
    setExpandedPaths(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const tree = useMemo(
    () => {
      if (!manifest) return null;
      const tree = buildTree(manifest.entries);
      const folderIcons = manifest.folderIcons || {};

      const applyFolderIcons = (node: TreeNode) => {
        if (node.path && folderIcons[node.path]) {
          const folderIcon = folderIcons[node.path];
          node.icon = folderIcon.icon;
          node.iconSvg = folderIcon.iconSvg;
          node.iconEmoji = folderIcon.iconEmoji;
        }
        for (const child of node.children.values()) {
          applyFolderIcons(child);
        }
      };

      applyFolderIcons(tree);
      return tree;
    },
    [manifest]
  );

  if (!manifest || !tree) {
    return (
      <Box>
        <Heading>Notes</Heading>
        <Text color="text.muted" mt={4}>
          No notes synced yet. Run the sync script to populate this page.
        </Text>
      </Box>
    );
  }

  return (
    <>
      <NextSeo title="Notes" description="Working notes on math and engineering, linked to each other" />
      <Box maxW="800px">
        <VStack align="flex-start" spacing={2} mb={6}>
          <Heading size="lg">Notes</Heading>
          <Text color="text.muted" fontSize="sm" lineHeight={1.6} maxW="600px">
            My working notes, mostly math and engineering, linked to each other.
            They get revised as I go rather than published once.
            Hover a link to preview it, or click to open it.
          </Text>
          <Text color="text.muted" fontSize="xs">
            {manifest.totalNotes} notes &middot; {totalLinks} links
          </Text>
        </VStack>

        <InputGroup mb={6} maxW="400px">
          <InputLeftElement pointerEvents="none" color="text.muted">
            <Icon as={LuSearch} boxSize="16px" />
          </InputLeftElement>
          <Input
            placeholder="Filter notes..."
            value={filter}
            onChange={e => setFilter(e.target.value)}
            size="md"
            variant="outline"
          />
        </InputGroup>

        <TreeView
          node={tree}
          filter={filter}
          expandedPaths={expandedPaths}
          togglePath={togglePath}
        />
      </Box>
    </>
  );
};

export default GardenIndex;

GardenIndex.getLayout = (page: JSX.Element) => (
  <Layout>{page}</Layout>
);

export async function getStaticProps() {
  const [manifest, graph] = await Promise.all([
    getGardenManifest(),
    getGardenGraph(),
  ]);

  // The full manifest carries an inline SVG per note (about 1 MB in total);
  // the index only needs titles, plus icons for folders.
  const slim: IndexManifest | null = manifest
    ? {
        ...manifest,
        entries: manifest.entries.map(({ slug, folder, originalTitle }) => ({
          slug,
          folder,
          originalTitle,
        })),
        folderIcons: Object.fromEntries(
          Object.entries(manifest.folderIcons || {}).map(([k, v]) => [k, slimIcon(v)])
        ),
      }
    : null;

  return {
    props: {
      manifest: slim,
      totalLinks: graph?.totalLinks || 0,
    },
    revalidate: 3600,
  };
}
