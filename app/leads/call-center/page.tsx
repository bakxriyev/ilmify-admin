'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { leadsApi, type Lead } from '@/services/leadsApi';
import { LEAD_STATUS, useLeadFlow } from '@/components/leads/flow';
import {
  Phone, RefreshCw, FlaskConical, X, Users, UserX,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { ReferrerTag } from '@/components/referral/shared';

export default function CallCenterPage() {
  const router = useRouter();
  const [allLeads, setAllLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [search, setSearch] = useState('');

  const loadData = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const l = await leadsApi.getAll({ exclude_status: 'archived' });
      setAllLeads(l);
    } catch { toast.error('Xatolik'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);
  const flow = useLeadFlow(() => loadData(true));

  const filteredLeads = useMemo(() => {
    let result = [...allLeads];
    if (filterStatus && filterStatus !== 'all') {
      result = result.filter(l => l.status === filterStatus);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(l =>
        l.first_name.toLowerCase().includes(q) ||
        l.last_name.toLowerCase().includes(q) ||
        l.phone_number.includes(q)
      );
    }
    return result;
  }, [allLeads, filterStatus, search]);

  const stats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const lead of filteredLeads) {
      counts[lead.status] = (counts[lead.status] || 0) + 1;
    }
    return {
      total: filteredLeads.length,
      new: counts['new'] || 0,
      contacted: counts['contacted'] || 0,
      interested: counts['interested'] || 0,
      not_interested: counts['not_interested'] || 0,
      trial_registered: counts['trial_registered'] || 0,
    };
  }, [filteredLeads]);

  const clearFilters = useCallback(() => {
    setFilterStatus('');
    setSearch('');
  }, []);

  const statCards = [
    { label: 'Jami', value: stats.total, color: 'blue' },
    { label: 'Yangi', value: stats.new, color: 'blue' },
    { label: 'Bog‘lanildi', value: stats.contacted, color: 'green' },
    { label: 'Qiziqqan', value: stats.interested, color: 'emerald' },
    { label: 'Qiziqmagan', value: stats.not_interested, color: 'red' },
    { label: 'Sinov darsida', value: stats.trial_registered, color: 'orange' },
  ];

  const anyFilterActive = filterStatus || search;

  return (
    <Layout>
      <div className="space-y-5 p-6 w-full">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Phone className="h-6 w-6 text-green-600" /> Call Center
            </h1>
            <p className="text-gray-500 text-sm">Qo‘ng‘iroq qilish, holatni belgilash, sinov darsiga yozish</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => router.push('/leads')} className="text-blue-600 border-blue-300">
              <Users className="h-4 w-4 mr-1.5" /> Barcha leadlar
            </Button>
            <Button variant="outline" onClick={() => router.push('/leads/trial')} className="text-orange-600 border-orange-300 hover:bg-orange-50">
              <FlaskConical className="h-4 w-4 mr-1.5" /> Sinov darslari
            </Button>
            <Button variant="outline" onClick={() => loadData()}><RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Yangilash</Button>
          </div>
        </div>

        {/* Stats - filtered */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {statCards.map((s, i) => (
            <Card key={i} className="border-0 shadow-sm">
              <CardContent className="p-3 text-center">
                <p className={`text-xl font-bold text-${s.color}-600`}>{s.value}</p>
                <p className="text-[10px] text-gray-500 truncate">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <Card className="border-0 shadow-sm">
          <CardContent className="p-3">
            <div className="flex flex-wrap gap-2 items-end">
              <div className="flex-1 min-w-[180px]">
                <Label className="text-[10px]">Qidirish</Label>
                <Input
                  placeholder="Ism, familiya, telefon..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
              <div>
                <Label className="text-[10px]">Holat</Label>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="h-8 w-36 text-sm"><SelectValue placeholder="Barchasi" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Barchasi</SelectItem>
                    {Object.entries(LEAD_STATUS).filter(([k]) => k !== 'archived').map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {anyFilterActive && (
                <Button size="sm" variant="ghost" onClick={clearFilters} className="h-8 text-sm text-gray-500">
                  <X className="h-3.5 w-3.5 mr-1" /> Tozalash
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card className="border-0 shadow-md">
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6 space-y-3">{[1,2,3,4,5].map(i => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}</div>
            ) : filteredLeads.length === 0 ? (
              <div className="text-center py-14 text-gray-500">
                <Phone className="h-14 w-14 mx-auto text-gray-300 mb-3" />
                <p className="font-medium">Leadlar mavjud emas</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gray-50">
                    <TableRow>
                      <TableHead className="text-xs">#</TableHead>
                      <TableHead className="text-xs">Ism / Familiya</TableHead>
                      <TableHead className="text-xs">Telefon</TableHead>
                      <TableHead className="text-xs">Kurslar</TableHead>
                      <TableHead className="text-xs">Holat</TableHead>
                      <TableHead className="text-xs">Sana</TableHead>
                      <TableHead className="text-xs text-right">Amallar</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLeads.map((lead, idx) => (
                      <TableRow key={lead.id} className="hover:bg-green-50/30">
                        <TableCell className="text-gray-400 text-xs">{idx + 1}</TableCell>
                        <TableCell className="font-medium text-sm">
                          {lead.first_name} {lead.last_name === '-' ? '' : lead.last_name}
                          {lead.referrer && <ReferrerTag by={lead.referrer} className="mt-0.5 flex" />}
                        </TableCell>
                        <TableCell>
                          <a href={`tel:${lead.phone_number}`} className="text-green-700 font-medium hover:underline flex items-center gap-1 text-sm">
                            <Phone className="h-3.5 w-3.5" /> {lead.phone_number}
                          </a>
                        </TableCell>
                        <TableCell className="text-gray-500 max-w-[140px] truncate text-xs">{lead.courses || lead.comment || '-'}</TableCell>
                        <TableCell>
                          {flow.status(lead)}
                        </TableCell>
                        <TableCell className="text-xs text-gray-500">
                          {new Date(lead.created_at).toLocaleDateString('uz-UZ')}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost" size="sm"
                              onClick={() => flow.trial(lead)}
                              className="h-8 px-2 text-xs"
                              title="Sinov darsiga yozish"
                              disabled={!flow.canTrial(lead)}
                            >
                              <FlaskConical className="h-4 w-4 mr-1" /> Sinov
                            </Button>
                            <Button
                              variant="ghost" size="sm"
                              onClick={() => flow.setStatus(lead, 'not_interested')}
                              className="text-red-600 h-8 w-8 p-0"
                              title="Qiziqmagan"
                              aria-label="Qiziqmagan"
                              disabled={flow.studies(lead) || lead.status === 'not_interested'}
                            >
                              <UserX className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost" size="sm"
                              onClick={() => {
                                window.open(`tel:${lead.phone_number}`, '_self');
                                // A call moves only a new lead on: a trial or a student keeps their stage.
                                if (lead.status === 'new') flow.setStatus(lead, 'contacted', true);
                              }}
                              className="text-green-600 h-8 w-8 p-0"
                              title="Qo'ng'iroq qilish"
                            >
                              <Phone className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {flow.dialogs}
      </div>
    </Layout>
  );
}
