'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import RestaurantForm from '@/components/RestaurantForm';
import { useAuth } from '@/components/auth';

export default function NewRestaurantPage() {
  const router = useRouter();
  const { refreshPending } = useAuth();
  return (
    <>
      <Link href="/restaurants" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft size={15} /> Restaurants
      </Link>
      <PageHeader title="Register a restaurant" subtitle="Add a restaurant to the platform yourself. You can add its owner now or later." />
      <RestaurantForm
        mode="create"
        onSaved={(id) => {
          refreshPending();
          router.push(`/restaurants/${id}`);
        }}
      />
    </>
  );
}
