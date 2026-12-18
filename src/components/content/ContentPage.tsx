"use client";

import { Contact, Images, LayoutTemplate, Megaphone, PanelBottom, Share2, Sparkles } from "lucide-react";
import { useState } from "react";
import { PageHeader, Tabs } from "@/components/ui";
import { FeaturedSection } from "./FeaturedSection";
import { HeroSection } from "./HeroSection";
import { AnnouncementSection, ContactSection, FooterSection, SocialSection } from "./InfoSections";
import { PromosSection } from "./PromosSection";

type Tab = "hero" | "featured" | "promos" | "announcement" | "footer" | "contact" | "social";

export function ContentPage() {
  const [tab, setTab] = useState<Tab>("hero");

  return (
    <>
      <PageHeader title="Website Content" description="Control what shoppers see on the TIPTOE storefront. Changes are saved to the store database." /* was "...saved to this browser." */ />
      <Tabs<Tab>
        className="mb-6"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "hero", label: "Hero", icon: <LayoutTemplate /> },
          { value: "featured", label: "Featured Products", icon: <Sparkles /> },
          { value: "promos", label: "Promotions", icon: <Images /> },
          { value: "announcement", label: "Announcement", icon: <Megaphone /> },
          { value: "footer", label: "Footer", icon: <PanelBottom /> },
          { value: "contact", label: "Contact", icon: <Contact /> },
          { value: "social", label: "Social", icon: <Share2 /> },
        ]}
      />
      {tab === "hero" && <HeroSection />}
      {tab === "featured" && <FeaturedSection />}
      {tab === "promos" && <PromosSection />}
      {tab === "announcement" && <AnnouncementSection />}
      {tab === "footer" && <FooterSection />}
      {tab === "contact" && <ContactSection />}
      {tab === "social" && <SocialSection />}
    </>
  );
}
