import { useRef, useState } from 'react';
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  Plus,
  X,
  Building2,
  Tags,
  Shield,
  Sliders,
  DatabaseBackup,
} from 'lucide-react';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { ROLE_LIST, ROLE_META, getRolePermissions } from '../lib/permissions';
import { exportToJSON } from '../lib/exports';
import type { AppDictionaries } from '../types/domain';
import {
  Button,
  Card,
  ConfirmDialog,
  DemoNoticeBanner,
  Field,
  Input,
  PageHeader,
  Textarea,
} from '../components/ui/Primitives';

type SettingsTab = 'profile' | 'dictionaries' | 'workflow' | 'roles' | 'data';

const DICT_LABELS: Record<keyof AppDictionaries, string> = {
  recordCategories: 'Record Categories',
  systemLabels: 'System Labels',
  retentionLabels: 'Retention Labels',
  purposeLabels: 'Consent Purpose Labels',
  sourceLabels: 'Consent Source Labels',
  intakeChannels: 'Intake Channels',
  branches: 'Branches / Locations',
  stageChangeLabels: 'Audit Stage Labels',
};

export function SettingsPage() {
  const restoreFileRef = useRef<HTMLInputElement>(null);

  const settings = usePrivacyStore((s) => s.settings);
  const departments = usePrivacyStore((s) => s.departments);
  const staff = usePrivacyStore((s) => s.staff);
  const requestTypes = usePrivacyStore((s) => s.requestTypes);
  const inventory = usePrivacyStore((s) => s.inventory);
  const consents = usePrivacyStore((s) => s.consents);
  const requests = usePrivacyStore((s) => s.requests);
  const tasks = usePrivacyStore((s) => s.tasks);
  const reviews = usePrivacyStore((s) => s.reviews);
  const audits = usePrivacyStore((s) => s.audits);
  const activity = usePrivacyStore((s) => s.activity);
  const notifications = usePrivacyStore((s) => s.notifications);
  const schemaVersion = usePrivacyStore((s) => s.schemaVersion);
  const activeUserId = usePrivacyStore((s) => s.activeUserId);
  const activeRole = usePrivacyStore((s) => s.activeRole);

  const updateSettings = usePrivacyStore((s) => s.updateSettings);
  const addDictionaryItem = usePrivacyStore((s) => s.addDictionaryItem);
  const removeDictionaryItem = usePrivacyStore((s) => s.removeDictionaryItem);
  const restoreBackup = usePrivacyStore((s) => s.restoreBackup);
  const resetDemoData = usePrivacyStore((s) => s.resetDemoData);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  const [tab, setTab] = useState<SettingsTab>('profile');
  const [profileForm, setProfileForm] = useState(settings.profile);
  const [numberingForm, setNumberingForm] = useState(settings.numbering);
  const [rulesForm, setRulesForm] = useState(settings.workflowRules);
  const [selectedDict, setSelectedDict] = useState<keyof AppDictionaries>('recordCategories');
  const [newDictValue, setNewDictValue] = useState('');
  const [resetOpen, setResetOpen] = useState(false);

  const handleExportBackup = () => {
    exportToJSON(
      {
        schemaVersion,
        departments,
        staff,
        requestTypes,
        inventory,
        consents,
        requests,
        tasks,
        reviews,
        audits,
        activity,
        notifications,
        settings,
        activeUserId,
        activeRole,
      },
      `leo-privacydesk-backup-${new Date().toISOString().slice(0, 10)}`
    );
    pushToast({ title: 'JSON backup downloaded', tone: 'success' });
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = restoreBackup(parsed);
      if (!res.ok) {
        pushToast({
          title: 'Backup restore rejected',
          description: res.error,
          tone: 'error',
        });
      } else {
        pushToast({ title: 'Backup restored successfully', tone: 'success' });
      }
    } catch {
      pushToast({
        title: 'Invalid JSON file',
        description: 'Selected file could not be parsed. Existing data was not modified.',
        tone: 'error',
      });
    } finally {
      e.target.value = '';
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Building2 }> = [
    { id: 'profile', label: 'Organization & Print', icon: Building2 },
    { id: 'dictionaries', label: 'Dictionaries & Labels', icon: Tags },
    { id: 'workflow', label: 'Rules & Numbering', icon: Sliders },
    { id: 'roles', label: 'Role Matrix (Simulated)', icon: Shield },
    { id: 'data', label: 'Backup & Reset', icon: DatabaseBackup },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & Local Configuration"
        subtitle="Configure organization profile, dropdown dictionaries, numbering prefixes, workflow rules, and backups."
      />

      <DemoNoticeBanner text="All settings persist in browser localStorage. Role permissions are simulated frontend UI controls, not production security." />

      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-lavender-100 text-lavender-800 dark:bg-lavender-950/60 dark:text-lavender-200'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'profile' && (
        <Card className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Organization Name (shown on printouts)">
              <Input
                value={profileForm.organizationName}
                onChange={(e) => setProfileForm({ ...profileForm, organizationName: e.target.value })}
              />
            </Field>
            <Field label="Primary Branch">
              <Input
                value={profileForm.displayBranch}
                onChange={(e) => setProfileForm({ ...profileForm, displayBranch: e.target.value })}
              />
            </Field>
            <Field label="Contact Email (Demo)">
              <Input
                value={profileForm.contactEmail}
                onChange={(e) => setProfileForm({ ...profileForm, contactEmail: e.target.value })}
              />
            </Field>
            <Field label="Contact Phone (Demo)">
              <Input
                value={profileForm.contactPhone}
                onChange={(e) => setProfileForm({ ...profileForm, contactPhone: e.target.value })}
              />
            </Field>
            <Field label="City / State">
              <Input
                value={`${profileForm.city}, ${profileForm.state}`}
                onChange={(e) => {
                  const [city, state] = e.target.value.split(',').map((s) => s.trim());
                  setProfileForm({ ...profileForm, city: city ?? '', state: state ?? '' });
                }}
              />
            </Field>
            <Field label="Currency Label">
              <Input
                value={profileForm.currency}
                onChange={(e) => setProfileForm({ ...profileForm, currency: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Print Footer Note">
            <Textarea
              rows={2}
              value={profileForm.printFooterNote}
              onChange={(e) => setProfileForm({ ...profileForm, printFooterNote: e.target.value })}
            />
          </Field>
          <div className="flex justify-end">
            <Button
              onClick={() => {
                updateSettings({ profile: profileForm });
                pushToast({ title: 'Organization profile saved', tone: 'success' });
              }}
            >
              <Save className="h-3.5 w-3.5" /> Save Profile
            </Button>
          </div>
        </Card>
      )}

      {tab === 'dictionaries' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          <Card className="p-2.5 space-y-1 h-fit">
            {(Object.keys(DICT_LABELS) as Array<keyof AppDictionaries>).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDict(key)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                  selectedDict === key
                    ? 'bg-lavender-50 text-lavender-700 dark:bg-lavender-950/60 dark:text-lavender-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {DICT_LABELS[key]} ({settings.dictionaries[key].length})
              </button>
            ))}
          </Card>

          <Card className="p-5 lg:col-span-3 space-y-4">
            <h2 className="text-sm font-semibold">{DICT_LABELS[selectedDict]}</h2>
            <div className="flex gap-2">
              <Input
                value={newDictValue}
                onChange={(e) => setNewDictValue(e.target.value)}
                placeholder={`Add new value to ${DICT_LABELS[selectedDict]}...`}
              />
              <Button
                onClick={() => {
                  const res = addDictionaryItem(selectedDict, newDictValue);
                  if (!res.ok) {
                    pushToast({ title: 'Could not add item', description: res.error, tone: 'warning' });
                  } else {
                    setNewDictValue('');
                    pushToast({ title: 'Dictionary item added', tone: 'success' });
                  }
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {settings.dictionaries[selectedDict].map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1 text-xs"
                >
                  {item}
                  <button
                    type="button"
                    aria-label={`Remove ${item}`}
                    onClick={() => removeDictionaryItem(selectedDict, item)}
                    className="text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'workflow' && (
        <Card className="p-5 space-y-5">
          <div>
            <h2 className="text-sm font-semibold mb-3">Reference Numbering Prefixes</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {(
                [
                  ['inventoryPrefix', 'Inventory'],
                  ['consentPrefix', 'Consent'],
                  ['requestPrefix', 'Request'],
                  ['taskPrefix', 'Task'],
                  ['reviewPrefix', 'Review'],
                  ['auditPrefix', 'Audit'],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={label}>
                  <Input
                    value={numberingForm[key]}
                    onChange={(e) =>
                      setNumberingForm({ ...numberingForm, [key]: e.target.value.toUpperCase() })
                    }
                    className="font-mono"
                  />
                </Field>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
            <h2 className="text-sm font-semibold">Workflow Guardrails (Local Rules)</h2>
            <Field label="Due-soon warning window (days before due date)">
              <Input
                type="number"
                min={1}
                max={30}
                value={rulesForm.defaultWarningDaysBeforeDue}
                onChange={(e) =>
                  setRulesForm({
                    ...rulesForm,
                    defaultWarningDaysBeforeDue: Math.max(1, Number(e.target.value) || 3),
                  })
                }
                className="w-32"
              />
            </Field>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={rulesForm.requireRedactionNoteForApproval}
                onChange={(e) =>
                  setRulesForm({
                    ...rulesForm,
                    requireRedactionNoteForApproval: e.target.checked,
                  })
                }
                className="rounded border-slate-300 text-lavender-600"
              />
              Require a redaction note before approving a response draft
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={rulesForm.requireAllTasksCompletedBeforeClose}
                onChange={(e) =>
                  setRulesForm({
                    ...rulesForm,
                    requireAllTasksCompletedBeforeClose: e.target.checked,
                  })
                }
                className="rounded border-slate-300 text-lavender-600"
              />
              Require all linked search tasks to be Completed/Cancelled before closing a request
            </label>
          </div>

          <div className="flex justify-end">
            <Button
              onClick={() => {
                updateSettings({ numbering: numberingForm, workflowRules: rulesForm });
                pushToast({ title: 'Rules and numbering saved', tone: 'success' });
              }}
            >
              <Save className="h-3.5 w-3.5" /> Save Rules
            </Button>
          </div>
        </Card>
      )}

      {tab === 'roles' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold">Simulated Role Permission Matrix</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Use the profile menu in the top header to switch active demonstration roles.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-900/70 text-[11px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-3">Permissions Enabled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {ROLE_LIST.map((role) => (
                  <tr key={role}>
                    <td className="py-3 px-4 font-medium whitespace-nowrap">
                      {ROLE_META[role].label}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        {getRolePermissions(role).map((perm) => (
                          <span
                            key={perm}
                            className="rounded-md bg-lavender-50 dark:bg-lavender-950/50 text-lavender-700 dark:text-lavender-300 px-2 py-0.5 font-mono text-[11px]"
                          >
                            {perm}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold">Export JSON Backup</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Download the entire local workspace ({requests.length} requests, {consents.length} consents,{' '}
              {inventory.length} inventory items) as a versioned JSON snapshot.
            </p>
            <Button variant="outline" onClick={handleExportBackup}>
              <Download className="h-3.5 w-3.5" /> Download Backup
            </Button>
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold">Restore JSON Backup</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Schema and foreign-key integrity are validated before applying. Invalid backups are safely rejected.
            </p>
            <input
              ref={restoreFileRef}
              type="file"
              accept=".json"
              onChange={handleRestoreFile}
              className="hidden"
            />
            <Button variant="outline" onClick={() => restoreFileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" /> Restore from JSON
            </Button>
          </Card>

          <Card className="p-5 space-y-3 border-rose-200 dark:border-rose-900/50">
            <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
              Reset Demo Data
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Clear all browser edits and restore the original synthetic Tamil Nadu demo fixtures.
            </p>
            <Button variant="danger" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Workspace
            </Button>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        title="Reset all demo data?"
        message="This will permanently clear any records you added or edited in this browser and restore the initial synthetic seed dataset."
        confirmLabel="Reset Demo Data"
        tone="danger"
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          setResetOpen(false);
        }}
      />
    </div>
  );
}
