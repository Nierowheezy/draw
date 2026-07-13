import React, { useState } from 'react';
import { useDrawing } from '../context/DrawingContext';
import { X, Users, Mail, Plus, Clipboard, Check, Trash2, AlertCircle } from 'lucide-react';

interface CollaborationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CollaborationModal({ isOpen, onClose }: CollaborationModalProps) {
  const { currentDrawing, currentUser, addCollaborator, removeCollaborator, isOnline } = useDrawing();
  const [email, setEmail] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleCopyLink = () => {
    const url = `${window.location.origin}/?drawing=${currentDrawing?.id}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAddCollab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    setError('');
    try {
      await addCollaborator(email);
      setEmail('');
    } catch (err: any) {
      setError(err.message || "Failed to add collaborator");
    } finally {
      setLoading(false);
    }
  };

  const isOwner = currentUser && currentDrawing && currentDrawing.ownerId === currentUser.uid;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="collaboration-modal-container">
      <div 
        className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-md p-6 relative shadow-2xl"
        id="collaboration-modal"
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-400 hover:text-white transition-colors p-1.5 hover:bg-neutral-800 rounded-lg"
          id="close-collaboration-modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-6">
          <div className="p-2 bg-purple-500/10 text-purple-400 rounded-xl">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Live Collaboration</h2>
            <p className="text-xs text-neutral-400">Invite others to edit your canvas in real time</p>
          </div>
        </div>

        {!currentUser ? (
          <div className="p-4 bg-amber-950/20 border border-amber-900/50 rounded-xl flex gap-3 text-xs text-amber-200">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold">Sign In Required</h4>
              <p className="mt-1">You must be signed in to host collaborative rooms or invite others.</p>
            </div>
          </div>
        ) : currentDrawing?.id.startsWith('local-') ? (
          <div className="p-4 bg-amber-950/20 border border-amber-900/50 rounded-xl flex gap-3 text-xs text-amber-200">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold">Cloud Drawing Required</h4>
              <p className="mt-1">Please create or switch to a Cloud drawing to enable real-time sharing!</p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Copy Link Section */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider">Shareable link</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  readOnly 
                  value={`${window.location.origin}/?drawing=${currentDrawing?.id}`}
                  className="flex-1 bg-neutral-950 border border-neutral-800 rounded-xl py-2 px-3 text-xs text-neutral-300 select-all outline-hidden"
                />
                <button 
                  onClick={handleCopyLink}
                  className="bg-neutral-800 hover:bg-neutral-700 text-white p-2 rounded-xl border border-neutral-700/50 transition-all flex items-center justify-center shrink-0 cursor-pointer"
                  title="Copy link"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Clipboard className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[10px] text-neutral-500">Anyone with this link can view and co-edit the drawing once added as collaborator.</p>
            </div>

            <div className="border-t border-neutral-800/80 my-4"></div>

            {/* Invite Form */}
            {isOwner ? (
              <form onSubmit={handleAddCollab} className="space-y-2">
                <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider">Invite Collaborator</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Mail className="absolute left-3 top-2.5 w-4 h-4 text-neutral-500" />
                    <input 
                      type="email" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="collaborator@example.com"
                      className="w-full bg-neutral-950 border border-neutral-800 focus:border-purple-500 rounded-xl py-2 pl-9 pr-3 text-xs text-white placeholder-neutral-600 outline-hidden transition-all"
                    />
                  </div>
                  <button 
                    type="submit"
                    disabled={loading || !isOnline}
                    className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-xl px-4 py-2 text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Invite</span>
                  </button>
                </div>
                {error && <p className="text-[11px] text-red-400">{error}</p>}
              </form>
            ) : (
              <p className="text-xs text-neutral-500 italic">Only the owner of this drawing can invite new collaborators.</p>
            )}

            {/* Collaborators List */}
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider">Active Collaborators</label>
              
              <div className="bg-neutral-950 border border-neutral-850 rounded-xl divide-y divide-neutral-850 overflow-hidden max-h-48 overflow-y-auto">
                <div className="p-3 flex items-center justify-between text-xs">
                  <div className="flex flex-col">
                    <span className="font-semibold text-white">Owner</span>
                    <span className="text-[10px] text-neutral-500">Host / Creator</span>
                  </div>
                  <span className="px-2 py-0.5 bg-purple-500/10 text-purple-400 border border-purple-500/20 rounded-md text-[10px] font-bold">
                    Owner
                  </span>
                </div>

                {currentDrawing?.collaborators.map((uid) => (
                  <div key={uid} className="p-3 flex items-center justify-between text-xs">
                    <div className="flex flex-col">
                      <span className="font-medium text-neutral-300">User ID: {uid.substring(0, 8)}...</span>
                    </div>
                    {isOwner && (
                      <button
                        onClick={() => removeCollaborator(uid)}
                        className="text-neutral-500 hover:text-red-400 p-1 rounded-md hover:bg-neutral-900 transition-colors cursor-pointer"
                        title="Revoke access"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}

                {(!currentDrawing?.collaborators || currentDrawing.collaborators.length === 0) && (
                  <div className="p-4 text-center text-xs text-neutral-500 italic">
                    No active collaborators yet. Invite someone above!
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
