'use client';

import React, { useState } from 'react';
import { listAudit } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { Button, Card, ErrorBox, PageHeader, Select, Spinner } from '@/components/ui';
import { AuditList } from '@/components/AuditList';

export default function ActivityPage() {
  const [type, setType] = useState('all');
  const { data, loading, error, reload } = useAsync(() => listAudit({ entityType: type, limit: 200 }), [type]);
  return (
    <>
      <PageHeader
        title="Activity log"
        subtitle="A record of every important admin action, so you always know who changed what."
        actions={
          <>
            <Select value={type} onChange={(e) => setType(e.target.value)} className="!w-44" aria-label="Filter">
              <option value="all">Everything</option>
              <option value="restaurant">Restaurants</option>
              <option value="offer">Offers</option>
              <option value="admin">Team</option>
            </Select>
            <Button variant="secondary" onClick={() => reload(true)}>Refresh</Button>
          </>
        }
      />
      <Card>
        {loading && !data ? <Spinner /> : error && !data ? <div className="p-6"><ErrorBox message={error} onRetry={() => reload()} /></div> : <AuditList entries={data ?? []} />}
      </Card>
    </>
  );
}
