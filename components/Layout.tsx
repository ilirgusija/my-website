import { Container } from "@chakra-ui/react";
import { PropsWithChildren } from "react";
import { PhoneTabBar, TAB_BAR_CLEARANCE } from "./PhoneTabBar";
import { TopNav } from "./TopNav";

function Layout({ children }: PropsWithChildren) {
  return (
    <Container
      position="relative"
      mt={{ base: 8, md: 20 }}
      pb={{ base: TAB_BAR_CLEARANCE, md: "10em" }}
      gap={{ md: 10 }}
    >
      <TopNav />
      <Container width="100%" maxW="2000px" position="relative" px={{ base: 4, md: 6, lg: 0 }}>
        {children}
      </Container>
      <PhoneTabBar />
    </Container>
  );
}

export default Layout;
