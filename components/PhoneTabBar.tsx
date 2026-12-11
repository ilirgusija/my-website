import {
  Box,
  Flex,
  Icon,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Text,
  useColorMode,
} from "@chakra-ui/react";
import Link from "next/link";
import { useRouter } from "next/router";
import type { IconType } from "react-icons";
import {
  FiBook,
  FiFeather,
  FiFileText,
  FiGithub,
  FiHome,
  FiLinkedin,
  FiMail,
  FiMoon,
  FiMoreHorizontal,
  FiSun,
} from "react-icons/fi";
import { useEmailHref } from "../lib/useEmailHref";

// Height of the bar itself, without the gap below it. Pages leave this much
// room (plus the iPhone home indicator area) at the bottom on phones.
export const TAB_BAR_HEIGHT = 64;
export const TAB_BAR_CLEARANCE = `calc(${TAB_BAR_HEIGHT + 28}px + env(safe-area-inset-bottom, 0px))`;

const TABS: { href: string; label: string; icon: IconType }[] = [
  { href: "/", label: "Home", icon: FiHome },
  { href: "/research", label: "Research", icon: FiFileText },
  { href: "/books", label: "Books", icon: FiBook },
  { href: "/garden", label: "Garden", icon: FiFeather },
];

// Frosted glass: a translucent fill over a blurred, slightly saturated copy of
// whatever scrolls underneath, with a thin light edge and a soft shadow.
const glass = {
  bg: "rgba(255, 250, 240, 0.62)",
  borderColor: "rgba(255, 255, 255, 0.55)",
  boxShadow:
    "0 10px 30px rgba(43, 36, 28, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.6)",
  _dark: {
    bg: "rgba(52, 46, 39, 0.62)",
    borderColor: "rgba(255, 236, 214, 0.12)",
    boxShadow:
      "0 10px 30px rgba(20, 15, 10, 0.45), inset 0 1px 0 rgba(255, 236, 214, 0.10)",
  },
  borderWidth: "1px",
  backdropFilter: "blur(22px) saturate(180%)",
  WebkitBackdropFilter: "blur(22px) saturate(180%)",
} as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

/** Bottom tab bar for phones, shown below the md breakpoint. */
export function PhoneTabBar() {
  const router = useRouter();
  const pathname = router.asPath.split(/[?#]/)[0];
  const { colorMode, toggleColorMode } = useColorMode();
  const emailHref = useEmailHref();
  const isDark = colorMode === "dark";

  return (
    <Flex
      as="nav"
      aria-label="Main"
      display={{ base: "flex", md: "none" }}
      position="fixed"
      left={0}
      right={0}
      bottom="calc(12px + env(safe-area-inset-bottom, 0px))"
      px={3}
      gap={2}
      zIndex={200}
      pointerEvents="none"
    >
      <Flex
        {...glass}
        flex={1}
        h={`${TAB_BAR_HEIGHT}px`}
        borderRadius="full"
        p="5px"
        pointerEvents="auto"
      >
        {TABS.map((tab) => {
          const active = isActive(pathname, tab.href);
          return (
            <Flex
              key={tab.href}
              as={Link}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              flex={1}
              direction="column"
              align="center"
              justify="center"
              gap="2px"
              borderRadius="full"
              color={active ? "accent.link" : "text.muted"}
              bg={active ? "rgba(43, 36, 28, 0.07)" : "transparent"}
              _dark={{ bg: active ? "rgba(224, 138, 98, 0.14)" : "transparent" }}
              transition="background 0.2s, color 0.2s"
              _active={{ transform: "scale(0.96)" }}
              sx={{ WebkitTapHighlightColor: "transparent" }}
            >
              <Icon as={tab.icon} boxSize="20px" strokeWidth={active ? 2.4 : 2} />
              <Text fontSize="10px" fontWeight={active ? 600 : 500} lineHeight="1">
                {tab.label}
              </Text>
            </Flex>
          );
        })}
      </Flex>

      <Box pointerEvents="auto">
        <Menu placement="top-end" gutter={10}>
          <MenuButton
            {...glass}
            aria-label="More"
            w={`${TAB_BAR_HEIGHT}px`}
            h={`${TAB_BAR_HEIGHT}px`}
            borderRadius="full"
            color="text.muted"
            sx={{ WebkitTapHighlightColor: "transparent" }}
          >
            <Icon as={FiMoreHorizontal} boxSize="22px" />
          </MenuButton>
          <MenuList
            {...glass}
            borderRadius="2xl"
            minW="190px"
            py={2}
            color="text.primary"
          >
            <MenuItem bg="transparent" icon={<Icon as={isDark ? FiSun : FiMoon} />} onClick={toggleColorMode}>
              {isDark ? "Light mode" : "Dark mode"}
            </MenuItem>
            <MenuItem bg="transparent" as="a" href="https://github.com/ilirgusija" target="_blank" icon={<Icon as={FiGithub} />}>
              GitHub
            </MenuItem>
            <MenuItem bg="transparent" as="a" href="https://linkedin.com/in/ilir-gusija" target="_blank" icon={<Icon as={FiLinkedin} />}>
              LinkedIn
            </MenuItem>
            <MenuItem bg="transparent" as="a" href={emailHref} icon={<Icon as={FiMail} />}>
              Email
            </MenuItem>
          </MenuList>
        </Menu>
      </Box>
    </Flex>
  );
}
