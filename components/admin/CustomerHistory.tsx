"use client";
import { useState } from "react";
import { Edit2, Trash2 } from "lucide-react";
import { EditLegacySubscriptionModal, LegacySubscriptionModal } from "./LegacyModals";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { endpoints } from "@/lib/apiService";

export function CustomerHistory({ 
  customerUlid, 
  subscriptions = [], 
  cancellationLogs = [], 
  onRefresh 
}: { 
  customerUlid: string; 
  subscriptions?: any[]; 
  cancellationLogs?: any[]; 
  onRefresh?: () => void; 
}) {
  const [showModal, setShowModal] = useState(false);
  const [editingSub, setEditingSub] = useState<any | null>(null);
  const [deletingSub, setDeletingSub] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  return (
    <div className="animate-in fade-in zoom-in-95 duration-300 space-y-8">
      {showModal && (
        <LegacySubscriptionModal 
          customerUlid={customerUlid} 
          onClose={() => setShowModal(false)}
          onSuccess={() => { setShowModal(false); if(onRefresh) onRefresh(); }}
        />
      )}
      {editingSub && (
        <EditLegacySubscriptionModal
          key={editingSub.ulid}
          customerUlid={customerUlid}
          subscription={editingSub}
          onClose={() => setEditingSub(null)}
          onSuccess={() => {
            setEditingSub(null);
            if (onRefresh) onRefresh();
          }}
        />
      )}
      <ConfirmationModal
        isOpen={!!deletingSub}
        onClose={() => !isDeleting && setDeletingSub(null)}
        isLoading={isDeleting}
        onConfirm={async () => {
          if (!deletingSub) return;
          try {
            setIsDeleting(true);
            await endpoints.customers.deleteLegacySubscription(customerUlid, deletingSub.ulid);
            setDeletingSub(null);
            if (onRefresh) onRefresh();
          } finally {
            setIsDeleting(false);
          }
        }}
        title="Delete Old Subscription"
        message={`Are you sure you want to delete "${deletingSub?.plan_name}" from subscription history?`}
        type="delete"
        confirmText={isDeleting ? "Deleting..." : "Yes, Delete"}
        cancelText="Cancel"
      />
      
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-neutral-900">Subscription History</h2>
          <button 
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-[#6A0FAD] text-white text-sm font-bold rounded-xl hover:bg-[#5b0c96] transition-colors"
          >
            Log Past Subscription
          </button>
        </div>
        
        <div className="bg-white border border-neutral-200 rounded-3xl overflow-hidden flex flex-col shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-neutral-50/50">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">Plan Name</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">Start Date</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">End Date</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">Total Bowls</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">Total Paid</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {subscriptions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-neutral-400 font-medium text-sm">
                      No subscriptions found for this customer.
                    </td>
                  </tr>
                ) : (
                  subscriptions.map((sub, idx) => (
                    <tr key={idx} className="hover:bg-neutral-50 transition-colors">
                      <td className="px-6 py-4 text-sm font-bold text-neutral-900">{sub.plan_name}</td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 text-xs font-bold rounded-full ${
                          sub.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                          sub.status === 'EXPIRED' ? 'bg-red-100 text-red-700' :
                          sub.status === 'CANCELLED' ? 'bg-amber-100 text-amber-700 border border-amber-200' :
                          'bg-neutral-100 text-neutral-700'
                        }`}>
                          {sub.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-neutral-500">{sub.start_date || "N/A"}</td>
                      <td className="px-6 py-4 text-sm font-medium text-neutral-500">{sub.end_date || "N/A"}</td>
                      <td className="px-6 py-4 text-sm font-bold text-neutral-900">{sub.total_bowls_allocated}</td>
                      <td className="px-6 py-4 text-sm font-bold text-neutral-900">₹{Number(sub.total_price_paid).toFixed(2)}</td>
                      <td className="px-6 py-4 text-right">
                        {sub.status !== "ACTIVE" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingSub(sub)}
                              className="p-2 rounded-lg text-neutral-600 hover:text-[#6A0FAD] hover:bg-purple-50 transition-colors cursor-pointer"
                              title="Edit old subscription"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingSub(sub)}
                              className="p-2 rounded-lg text-neutral-600 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              title="Delete old subscription"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-neutral-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Plan Deletion & Cancellation Logs */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-xl font-bold text-neutral-900">Plan Deletion & Cancellation Logs</h2>
          <span className="text-xs bg-neutral-100 text-neutral-600 px-2 py-0.5 rounded-full font-bold">
            {cancellationLogs.length}
          </span>
        </div>

        <div className="bg-white border border-neutral-200 rounded-3xl overflow-hidden flex flex-col shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-neutral-50/50">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">Date & Time</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">Deleted By</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">Plan</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">Transaction / Wallet</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">Remaining Bowls</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-500 uppercase tracking-wider">Reason / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {cancellationLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-neutral-400 font-medium text-sm">
                      No plan cancellations logged for this customer.
                    </td>
                  </tr>
                ) : (
                  cancellationLogs.map((log: any, idx: number) => (
                    <tr key={idx} className="hover:bg-neutral-50 transition-colors">
                      <td className="px-6 py-4 text-sm font-medium text-neutral-500 whitespace-nowrap">{log.created_at || "—"}</td>
                      <td className="px-6 py-4 text-sm font-bold text-neutral-800">{log.admin_name || "Admin"}</td>
                      <td className="px-6 py-4 text-sm font-bold text-[#6A0FAD]">{log.plan_name}</td>
                      <td className="px-6 py-4 text-sm">
                        {log.removed_transaction ? (
                          <div className="space-y-1">
                            {Number(log.refund_amount) > 0 ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-50 text-green-700 text-xs font-bold rounded-lg border border-green-200">
                                {log.options_selected?.allocated_bowls > 0 ? "Unused-bowl refund" : "Refund issued"} · ₹{Number(log.refund_amount).toFixed(2)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-neutral-50 text-neutral-500 text-xs font-bold rounded-lg border border-neutral-200">No unused-bowl refund issued</span>
                            )}
                            {log.options_selected?.allocated_bowls > 0 && (
                              <>
                                <p className="text-[10px] text-neutral-500">
                                  {log.options_selected.consumed_bowls} used / {log.options_selected.allocated_bowls} allocated
                                  {Number(log.options_selected.average_bowl_value) > 0 ? ` · ₹${Number(log.options_selected.average_bowl_value).toFixed(2)} per bowl` : ""}
                                </p>
                                {Number(log.options_selected.amount_paid) > 0 && (
                                  <p className="text-[10px] text-neutral-500">Paid ₹{Number(log.options_selected.amount_paid).toFixed(2)} · used value ₹{Number(log.options_selected.consumed_value || 0).toFixed(2)}</p>
                                )}
                              </>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-neutral-400 font-medium">No wallet refund requested</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {log.removed_bowls ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-red-50 text-red-700 text-xs font-bold rounded-lg border border-red-200">
                            Cleared {log.bowls_deducted} Bowls
                          </span>
                        ) : (
                          <span className="text-xs text-neutral-400 font-medium">Bowls Kept</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-neutral-600 max-w-xs truncate">
                        {log.reason || "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
