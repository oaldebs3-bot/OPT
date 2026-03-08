import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Package, 
  PlusCircle, 
  History, 
  Search, 
  CheckCircle2, 
  AlertCircle,
  MapPin,
  Phone,
  User,
  Calendar,
  ArrowRightLeft,
  MessageSquare,
  Send,
  Truck,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Family {
  id: number;
  head_name: string;
  national_id: string;
  member_count: number;
  address: string;
  phone: string;
  last_received_at: string | null;
  notified_at: string | null;
  agent_id: number | null;
  agent_name: string | null;
  agent_phone: string | null;
  total_received: number;
}

interface Stats {
  totalFamilies: number;
  totalDistributions: number;
  totalAgents: number;
  recentDistributions: { head_name: string; received_at: string }[];
}

interface Agent {
  id: number;
  name: string;
  type: string;
  phone: string;
  region: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'families' | 'agents'>('families');
  const [families, setFamilies] = useState<Family[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isAddingAgent, setIsAddingAgent] = useState(false);
  const [search, setSearch] = useState('');
  const [formData, setFormData] = useState({
    head_name: '',
    national_id: '',
    member_count: 1,
    address: '',
    phone: ''
  });
  const [agentFormData, setAgentFormData] = useState({
    name: '',
    type: 'معتمد',
    phone: '',
    region: ''
  });

  const fetchData = async () => {
    try {
      const [fRes, sRes, aRes] = await Promise.all([
        fetch('/api/families'),
        fetch('/api/stats'),
        fetch('/api/agents')
      ]);
      const fData = await fRes.json();
      const sData = await sRes.json();
      const aData = await aRes.json();
      setFamilies(fData);
      setStats(sData);
      setAgents(aData);
    } catch (err) {
      console.error('Failed to fetch data', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/families', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        setIsAdding(false);
        setFormData({ head_name: '', national_id: '', member_count: 1, address: '', phone: '' });
        fetchData();
      }
    } catch (err) {
      console.error('Failed to add family', err);
    }
  };

  const handleDistribute = async (id: number) => {
    if (!confirm('هل أنت متأكد من تسليم جرة الغاز لهذه العائلة؟')) return;
    try {
      const res = await fetch(`/api/distribute/${id}`, { method: 'POST' });
      if (res.ok) fetchData();
    } catch (err) {
      console.error('Failed to distribute', err);
    }
  };

  const handleNotify = async (family: Family, type: 'whatsapp' | 'sms') => {
    let message = `مرحباً ${family.head_name}، يرجى العلم أنه قد حان موعد استلام جرة الغاز الخاصة بكم. يرجى مراجعة مركز التوزيع في أقرب وقت.`;
    
    if (family.agent_name && family.agent_phone) {
      message += `\nالمعتمد المسؤول: ${family.agent_name}\nرقم هاتف المعتمد: ${family.agent_phone}`;
    }

    if (type === 'whatsapp') {
      const cleanPhone = family.phone.replace(/\D/g, '');
      const waUrl = `https://wa.me/${cleanPhone.startsWith('0') ? '963' + cleanPhone.slice(1) : cleanPhone}?text=${encodeURIComponent(message)}`;
      window.open(waUrl, '_blank');
    } else {
      // For SMS, we can use a tel: link which opens the messaging app on mobile
      const telUrl = `sms:${family.phone}?body=${encodeURIComponent(message)}`;
      window.location.href = telUrl;
    }

    try {
      const res = await fetch(`/api/notify/${family.id}`, { method: 'POST' });
      if (res.ok) fetchData();
    } catch (err) {
      console.error('Failed to notify', err);
    }
  };

  const handleAgentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(agentFormData)
      });
      if (res.ok) {
        setIsAddingAgent(false);
        setAgentFormData({ name: '', type: 'معتمد', phone: '', region: '' });
        fetchData();
      }
    } catch (err) {
      console.error('Failed to add agent', err);
    }
  };

  const handleDeleteAgent = async (id: number) => {
    if (!confirm('هل أنت متأكد من حذف هذا المعتمد/المندوب؟')) return;
    try {
      const res = await fetch(`/api/agents/${id}`, { method: 'DELETE' });
      if (res.ok) fetchData();
    } catch (err) {
      console.error('Failed to delete agent', err);
    }
  };

  const handleAutoAssign = async () => {
    try {
      const res = await fetch('/api/families/auto-assign', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        alert(`تم توزيع ${data.assignedCount} عائلة على المعتمدين بنجاح بناءً على الحي.`);
        fetchData();
      }
    } catch (err) {
      console.error('Failed to auto-assign', err);
    }
  };

  const filteredFamilies = families.filter(f => 
    f.head_name.includes(search) || f.national_id.includes(search)
  );

  // Priority calculation: Days since last received * member count
  const getPriority = (family: Family) => {
    if (!family.last_received_at) return 999; // Never received
    const last = new Date(family.last_received_at).getTime();
    const now = new Date().getTime();
    const days = (now - last) / (1000 * 60 * 60 * 24);
    return Math.round(days * (family.member_count * 0.5));
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1A1A1A] font-sans dir-rtl" dir="rtl">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-600 p-2 rounded-lg">
              <Package className="text-white w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">نظام توزيع الغاز العادل</h1>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={() => activeTab === 'families' ? setIsAdding(true) : setIsAddingAgent(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors font-medium"
            >
              <PlusCircle size={20} />
              <span>{activeTab === 'families' ? 'إضافة عائلة' : 'إضافة معتمد'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tab Switcher */}
        <div className="flex gap-2 mb-8 bg-gray-100 p-1 rounded-xl w-fit">
          <button 
            onClick={() => setActiveTab('families')}
            className={`px-6 py-2 rounded-lg font-bold transition-all ${activeTab === 'families' ? 'bg-white shadow-sm text-emerald-600' : 'text-gray-500 hover:text-gray-700'}`}
          >
            العائلات
          </button>
          <button 
            onClick={() => setActiveTab('agents')}
            className={`px-6 py-2 rounded-lg font-bold transition-all ${activeTab === 'agents' ? 'bg-white shadow-sm text-emerald-600' : 'text-gray-500 hover:text-gray-700'}`}
          >
            المعتمدون والمندوبون
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                <Users size={24} />
              </div>
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">إجمالي العائلات</span>
            </div>
            <div className="text-3xl font-bold">{stats?.totalFamilies || 0}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
                <CheckCircle2 size={24} />
              </div>
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">عمليات التوزيع</span>
            </div>
            <div className="text-3xl font-bold">{stats?.totalDistributions || 0}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-purple-50 rounded-lg text-purple-600">
                <Truck size={24} />
              </div>
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">المعتمدون</span>
            </div>
            <div className="text-3xl font-bold">{stats?.totalAgents || 0}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-amber-50 rounded-lg text-amber-600">
                <History size={24} />
              </div>
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">آخر توزيع</span>
            </div>
            <div className="text-sm font-medium text-gray-600 truncate">
              {stats?.recentDistributions[0]?.head_name || 'لا يوجد بيانات'}
            </div>
          </div>
        </div>

        {activeTab === 'families' ? (
          /* Families Content Area */
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <ArrowRightLeft className="text-emerald-600" size={20} />
                  قائمة الانتظار والأولوية
                </h2>
                <button 
                  onClick={handleAutoAssign}
                  className="text-xs bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-lg border border-emerald-100 hover:bg-emerald-100 transition-colors font-bold flex items-center gap-1"
                >
                  <ShieldCheck size={14} />
                  توزيع تلقائي حسب الحي
                </button>
              </div>
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input 
                  type="text" 
                  placeholder="بحث بالاسم أو الرقم الوطني..."
                  className="pr-10 pl-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none w-full md:w-80 transition-all text-right"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-xs font-bold uppercase tracking-wider">
                    <th className="px-6 py-4">رب العائلة</th>
                    <th className="px-6 py-4">الحي / المعتمد</th>
                    <th className="px-6 py-4">عدد الأفراد</th>
                    <th className="px-6 py-4">آخر استلام</th>
                    <th className="px-6 py-4">الأولوية</th>
                    <th className="px-6 py-4">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredFamilies.map((family) => (
                    <tr key={family.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-bold text-gray-900">{family.head_name}</div>
                        <div className="text-xs text-gray-400">{family.national_id}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-gray-700">{family.address}</div>
                        {family.agent_name ? (
                          <div className="text-xs text-emerald-600 flex items-center gap-1 mt-0.5">
                            <Truck size={12} />
                            {family.agent_name}
                          </div>
                        ) : (
                          <div className="text-xs text-red-400 italic mt-0.5">لم يتم التعيين</div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {family.member_count} أفراد
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {family.last_received_at ? new Date(family.last_received_at).toLocaleDateString('ar-SY') : 'لم يستلم بعد'}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-gray-100 h-1.5 rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${getPriority(family) > 50 ? 'bg-red-500' : 'bg-emerald-500'}`}
                              style={{ width: `${Math.min(getPriority(family), 100)}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold">{getPriority(family)}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <button 
                            onClick={() => handleDistribute(family.id)}
                            className="text-emerald-600 hover:text-emerald-700 font-bold text-sm flex items-center gap-1"
                          >
                            <CheckCircle2 size={16} />
                            تسليم
                          </button>
                          <div className="h-4 w-px bg-gray-200" />
                          <button 
                            onClick={() => handleNotify(family, 'whatsapp')}
                            className="text-blue-600 hover:text-blue-700 font-bold text-sm flex items-center gap-1"
                            title="إرسال عبر واتساب"
                          >
                            <MessageSquare size={16} />
                            {family.notified_at ? 'تم التنبيه' : 'تنبيه'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* Agents Content Area */
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <ShieldCheck className="text-emerald-600" size={20} />
                قائمة المعتمدين والمندوبين
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-xs font-bold uppercase tracking-wider">
                    <th className="px-6 py-4">الاسم</th>
                    <th className="px-6 py-4">النوع</th>
                    <th className="px-6 py-4">رقم الهاتف</th>
                    <th className="px-6 py-4">المنطقة</th>
                    <th className="px-6 py-4">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {agents.map((agent) => (
                    <tr key={agent.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-bold text-gray-900">{agent.name}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${agent.type === 'معتمد' ? 'bg-purple-100 text-purple-800' : 'bg-amber-100 text-amber-800'}`}>
                          {agent.type}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">{agent.phone}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">{agent.region}</td>
                      <td className="px-6 py-4">
                        <button 
                          onClick={() => handleDeleteAgent(agent.id)}
                          className="text-red-500 hover:text-red-700 transition-colors"
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {agents.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-gray-400 italic">
                        لا يوجد معتمدون مسجلون حالياً
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Add Family Modal */}
      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAdding(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden"
            >
              <div className="p-8">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-2xl font-bold">تسجيل عائلة جديدة</h3>
                  <button onClick={() => setIsAdding(false)} className="text-gray-400 hover:text-gray-600">
                    <AlertCircle size={24} />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                      <User size={16} className="text-emerald-600" />
                      اسم رب العائلة الثلاثي
                    </label>
                    <input 
                      required
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                      value={formData.head_name}
                      onChange={e => setFormData({...formData, head_name: e.target.value})}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                        <AlertCircle size={16} className="text-emerald-600" />
                        الرقم الوطني
                      </label>
                      <input 
                        required
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                        value={formData.national_id}
                        onChange={e => setFormData({...formData, national_id: e.target.value})}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                        <Users size={16} className="text-emerald-600" />
                        عدد الأفراد
                      </label>
                      <input 
                        type="number"
                        min="1"
                        required
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                        value={formData.member_count}
                        onChange={e => setFormData({...formData, member_count: parseInt(e.target.value)})}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                      <MapPin size={16} className="text-emerald-600" />
                      العنوان بالتفصيل
                    </label>
                    <input 
                      required
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                      value={formData.address}
                      onChange={e => setFormData({...formData, address: e.target.value})}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                      <Phone size={16} className="text-emerald-600" />
                      رقم الهاتف
                    </label>
                    <input 
                      required
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                      value={formData.phone}
                      onChange={e => setFormData({...formData, phone: e.target.value})}
                    />
                  </div>

                  <button 
                    type="submit"
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-emerald-200 transition-all transform active:scale-[0.98]"
                  >
                    إتمام التسجيل
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Agent Modal */}
      <AnimatePresence>
        {isAddingAgent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddingAgent(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden"
            >
              <div className="p-8">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-2xl font-bold">إضافة معتمد/مندوب</h3>
                  <button onClick={() => setIsAddingAgent(false)} className="text-gray-400 hover:text-gray-600">
                    <AlertCircle size={24} />
                  </button>
                </div>

                <form onSubmit={handleAgentSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                      <User size={16} className="text-emerald-600" />
                      الاسم الكامل
                    </label>
                    <input 
                      required
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right"
                      value={agentFormData.name}
                      onChange={e => setAgentFormData({...agentFormData, name: e.target.value})}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                      <ShieldCheck size={16} className="text-emerald-600" />
                      النوع
                    </label>
                    <select 
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right"
                      value={agentFormData.type}
                      onChange={e => setAgentFormData({...agentFormData, type: e.target.value})}
                    >
                      <option value="معتمد">معتمد</option>
                      <option value="مندوب">مندوب</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                      <Phone size={16} className="text-emerald-600" />
                      رقم الهاتف
                    </label>
                    <input 
                      required
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right"
                      value={agentFormData.phone}
                      onChange={e => setAgentFormData({...agentFormData, phone: e.target.value})}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                      <MapPin size={16} className="text-emerald-600" />
                      المنطقة/الحي
                    </label>
                    <input 
                      required
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right"
                      value={agentFormData.region}
                      onChange={e => setAgentFormData({...agentFormData, region: e.target.value})}
                    />
                  </div>

                  <button 
                    type="submit"
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-emerald-200 transition-all transform active:scale-[0.98]"
                  >
                    حفظ البيانات
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center text-gray-400 text-sm">
        <p>© {new Date().getFullYear()} نظام توزيع الغاز العادل - مدينة سورية</p>
        <p className="mt-1 italic">نعمل معاً من أجل توزيع عادل ومستدام للموارد</p>
      </footer>
    </div>
  );
}
