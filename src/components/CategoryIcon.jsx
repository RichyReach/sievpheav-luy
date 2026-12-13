import React from 'react';
import {
  Utensils,
  Coffee,
  Fuel,
  ShoppingBag,
  Home,
  ShoppingCart,
  HeartPulse,
  Sparkles,
  MoreHorizontal,
  Briefcase,
  TrendingUp,
  Gift,
  Wallet,
  Tag,
  Car,
  Smartphone,
  GraduationCap,
  Plane
} from 'lucide-react';

const ICON_MAP = {
  Utensils,
  Coffee,
  Fuel,
  ShoppingBag,
  Home,
  ShoppingCart,
  HeartPulse,
  Sparkles,
  MoreHorizontal,
  Briefcase,
  TrendingUp,
  Gift,
  Wallet,
  Tag,
  Car,
  Smartphone,
  GraduationCap,
  Plane
};

export const AVAILABLE_ICON_NAMES = Object.keys(ICON_MAP);

export function CategoryIcon({ name, size = 18, strokeWidth = 2 }) {
  const Icon = ICON_MAP[name] || Tag;
  return <Icon size={size} strokeWidth={strokeWidth} />;
}
