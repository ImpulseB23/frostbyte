<script setup lang="ts">
import SiteNav from './components/SiteNav.vue'
import HeroSection from './components/HeroSection.vue'
import MechanicsSection from './components/MechanicsSection.vue'
import PlatformGrid from './components/PlatformGrid.vue'
import FeatureList from './components/FeatureList.vue'
import StackTable from './components/StackTable.vue'
import CommunitySection from './components/CommunitySection.vue'
import SiteFooter from './components/SiteFooter.vue'
import { useScrollFade } from './composables/useScrollFade'

useScrollFade('.fade-in')
</script>

<template>
  <SiteNav />
  <main>
    <HeroSection />
    <MechanicsSection />
    <PlatformGrid />
    <FeatureList />
    <StackTable />
    <CommunitySection />
  </main>
  <SiteFooter />
</template>

<style scoped>
main {
  flex: 1;
  position: relative;
  z-index: 2;
}
</style>
