"use client";

import { motion } from "framer-motion";
import { Button, Chip, Stack, Typography } from "@mui/material";
import { Sparkles, MousePointerClick, Layers } from "lucide-react";
import UiverseButton from "@/components/uiverse/UiverseButton";
import UiverseCard from "@/components/uiverse/UiverseCard";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-10 px-6 py-24">
      {/* Framer Motion hero */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="flex flex-col items-center gap-4 text-center"
      >
        <Chip icon={<Sparkles size={16} />} label="Next.js + MUI + Motion" color="primary" />
        <Typography variant="h2" align="center" sx={{ fontWeight: 700 }}>
          Official Website
        </Typography>
        <Typography variant="body1" color="text.secondary" align="center" sx={{ maxWidth: 560 }}>
          Animation stack (Framer Motion, GSAP, Lenis) and UI stack
          (Material UI, Radix, Lucide, UIverse) are installed and wired up.
        </Typography>
      </motion.div>

      {/* Material UI */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5, delay: 0.1 }}
      >
        <Stack direction="row" spacing={2} sx={{ justifyContent: "center" }}>
          <Button variant="contained" startIcon={<MousePointerClick size={18} />}>
            MUI Button
          </Button>
          <Button variant="outlined" startIcon={<Layers size={18} />}>
            Outlined
          </Button>
        </Stack>
      </motion.div>

      {/* UIverse */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        <UiverseCard className="flex flex-col items-center gap-4">
          <p className="font-medium">UIverse components live in src/components/uiverse</p>
          <UiverseButton onClick={() => alert("UIverse button works!")}>
            UIverse Button
          </UiverseButton>
        </UiverseCard>
      </motion.div>
    </main>
  );
}
