import React, { useState } from 'react';
import {
  HeartHandshake,
  Link2,
  Unlink,
  Check,
  X,
  Copy,
  Send,
  Clock,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';
import { getInitials } from '../firebase/service';

export function PartnerView({
  activeUser,
  partnerUser,
  acceptedLink,
  incomingRequests,
  outgoingRequests,
  onSendRequest,
  onCancelRequest,
  onAcceptRequest,
  onDeclineRequest,
  onUnlink,
  onNotify
}) {
  const [inviteInput, setInviteInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmUnlink, setConfirmUnlink] = useState(false);

  const isLinked = Boolean(acceptedLink && partnerUser);
  const hasOutgoing = outgoingRequests.length > 0;
  const hasIncoming = incomingRequests.length > 0;

  const handleCopyCode = () => {
    if (navigator.clipboard && activeUser.inviteCode) {
      navigator.clipboard.writeText(activeUser.inviteCode).catch(() => {});
    }
    onNotify(`បានចម្លងកូដ ${activeUser.inviteCode} រួចរាល់`);
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    const cleaned = inviteInput.trim();
    if (!cleaned) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await onSendRequest(cleaned);
      setInviteInput('');
    } catch (err) {
      setErrorMsg(err?.message || 'មិនអាចផ្ញើសំណើបានទេ សូមសាកម្តងទៀត');
    } finally {
      setBusy(false);
    }
  };

  const pendingPreviewPartner = hasOutgoing
    ? {
        name: outgoingRequests[0].toName,
        email: outgoingRequests[0].toEmail,
        color: outgoingRequests[0].toColor || '#5B5BD6',
        initials: getInitials(outgoingRequests[0].toName)
      }
    : hasIncoming
      ? {
          name: incomingRequests[0].fromName,
          email: incomingRequests[0].fromEmail,
          color: incomingRequests[0].fromColor || '#5B5BD6',
          initials: getInitials(incomingRequests[0].fromName)
        }
      : null;

  const displayPartner = isLinked ? partnerUser : pendingPreviewPartner;

  return (
    <>
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="section-title" style={{ fontSize: 19 }}>
            ភ្ជាប់គណនីដៃគូ (Link & Merge)
          </h2>
          <span className="section-sub">
            បញ្ចូលបញ្ជីទាំងពីរនាក់មើលរួមគ្នា ដោយរក្សាបញ្ជីផ្ទាល់ខ្លួនដាច់ដោយឡែក
          </span>
        </div>
      </div>

      {/* Main Partner Status Card */}
      <section className="card partner-status-card">
        <div className="partner-pair-visual">
          <div className="pair-person">
            <div className="avatar-circle lg" style={{ background: activeUser.color }}>
              {activeUser.initials}
            </div>
            <strong style={{ fontSize: 14 }}>{activeUser.name}</strong>
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>អ្នក (កំពុងប្រើ)</span>
          </div>

          <div
            className={`pair-link-line ${
              isLinked ? 'linked' : hasOutgoing || hasIncoming ? 'pending' : 'unlinked'
            }`}
          >
            {isLinked ? (
              <>
                <Link2 size={15} />
                បានភ្ជាប់រួមគ្នា
              </>
            ) : hasOutgoing || hasIncoming ? (
              <>
                <Clock size={15} />
                រង់ចាំការយល់ព្រម
              </>
            ) : (
              <>
                <Unlink size={15} />
                មិនទាន់ភ្ជាប់
              </>
            )}
          </div>

          <div className="pair-person" style={{ opacity: displayPartner ? 1 : 0.45 }}>
            <div
              className="avatar-circle lg"
              style={{ background: displayPartner ? displayPartner.color : '#94A3B8' }}
            >
              {displayPartner ? displayPartner.initials : '?'}
            </div>
            <strong style={{ fontSize: 14 }}>
              {displayPartner ? displayPartner.name : 'ដៃគូ'}
            </strong>
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              {displayPartner ? displayPartner.email : 'មិនទាន់មាន'}
            </span>
          </div>
        </div>

        {/* Incoming Merge Requests */}
        {hasIncoming &&
          incomingRequests.map((req) => (
            <div
              key={req.id}
              style={{
                padding: 18,
                borderRadius: 16,
                background: 'var(--partner-soft)',
                border: '1px solid rgba(91, 91, 214, 0.25)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <HeartHandshake size={22} style={{ color: 'var(--partner)', flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>
                    សំណើភ្ជាប់គណនីពី {req.fromName}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    {req.fromName} ({req.fromEmail}) ស្នើសុំភ្ជាប់បញ្ជីចំណូល-ចំណាយរួមគ្នា។ តើអ្នកយល់ព្រមដែរឬទេ?
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={isLinked}
                  onClick={() => onAcceptRequest(req.id)}
                >
                  <Check size={16} />
                  យល់ព្រមភ្ជាប់ (Confirm Merge)
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onDeclineRequest(req.id)}
                >
                  <X size={16} />
                  បដិសេធ
                </button>
              </div>
            </div>
          ))}

        {/* Outgoing Pending Requests */}
        {hasOutgoing &&
          outgoingRequests.map((req) => (
            <div
              key={req.id}
              style={{
                padding: 18,
                borderRadius: 16,
                background: 'var(--warning-soft)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>
                  បានផ្ញើសំណើទៅកាន់ {req.toName} ({req.toEmail})
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                  កំពុងរង់ចាំ <strong>{req.toName}</strong> ចូលគណនីរបស់គាត់ ហើយចុច «យល់ព្រម» ទើបអាចមើលបញ្ជីគ្នាទៅវិញទៅមក និងសរុបរួមគ្នាបាន។
                </div>
              </div>
              <div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onCancelRequest(req.id)}
                >
                  បោះបង់សំណើ
                </button>
              </div>
            </div>
          ))}

        {/* Linked Active State */}
        {isLinked && (
          <>
            <div className="permission-grid">
              <div className="perm-tile">
                <strong>១. ផ្ទាល់ខ្លួន (Personal)</strong>
                <span>បញ្ជីរបស់អ្នក និងរបស់ដៃគូនៅដាច់ដោយឡែកពីគ្នា កែបានតែកំណត់ត្រាខ្លួនឯង។</span>
              </div>
              <div className="perm-tile">
                <strong>២. មើលរបស់ដៃគូ</strong>
                <span>អ្នកទាំងពីរអាចបើកមើលបញ្ជីចំណូល-ចំណាយរបស់គ្នាទៅវិញទៅមកដោយតម្លាភាព។</span>
              </div>
              <div className="perm-tile">
                <strong>៣. រួមគ្នា (Merge)</strong>
                <span>បូកសរុបទឹកប្រាក់ទាំងពីរនាក់ដោយស្វ័យប្រវត្តិ ដើម្បីដឹងថាគ្រួសារចាយអស់ប៉ុន្មាន។</span>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
                paddingTop: 6,
                borderTop: '1px solid var(--border)'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  color: 'var(--text-muted)'
                }}
              >
                <ShieldCheck size={16} style={{ color: 'var(--income)' }} />
                <span>
                  បានភ្ជាប់រួមគ្នា {acceptedLink.linkedAt ? `តាំងពីថ្ងៃ ${acceptedLink.linkedAt}` : 'ដោយជោគជ័យ'}
                </span>
              </div>

              {!confirmUnlink ? (
                <button
                  type="button"
                  className="btn btn-danger-soft btn-sm"
                  onClick={() => setConfirmUnlink(true)}
                >
                  <Unlink size={15} />
                  ផ្តាច់ការភ្ជាប់
                </button>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12.5, color: 'var(--expense)', fontWeight: 600 }}>
                    ប្រាកដថាចង់ផ្តាច់មែនទេ?
                  </span>
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-sm"
                    onClick={() => {
                      setConfirmUnlink(false);
                      onUnlink(acceptedLink.id);
                    }}
                  >
                    បាទ/ចាស ផ្តាច់
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setConfirmUnlink(false)}
                  >
                    ទេ
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* Unlinked Send Form */}
        {!isLinked && !hasOutgoing && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {errorMsg && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 9,
                  padding: '11px 13px',
                  borderRadius: 12,
                  background: 'var(--expense-soft)',
                  color: 'var(--expense)',
                  fontSize: 13,
                  fontWeight: 500
                }}
              >
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            <form
              onSubmit={handleSubmitRequest}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="field">
                <label>បញ្ចូល Email ឬ កូដអញ្ជើញរបស់ដៃគូ</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    className="input"
                    style={{ flex: 1, minWidth: 200 }}
                    placeholder="ឧ. wife@gmail.com ឬ SL-3107"
                    value={inviteInput}
                    onChange={(e) => setInviteInput(e.target.value)}
                    disabled={busy}
                    required
                  />
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    <Send size={15} />
                    {busy ? 'កំពុងផ្ញើ...' : 'ផ្ញើសំណើភ្ជាប់'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Always show Own Invite Code for easy sharing */}
        <div className="invite-code-box">
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              កូដអញ្ជើញផ្ទាល់ខ្លួនរបស់ {activeUser.name}
            </div>
            <div className="invite-code-val num">{activeUser.inviteCode || '---'}</div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyCode}>
            <Copy size={14} />
            ចម្លងកូដ
          </button>
        </div>
      </section>
    </>
  );
}
