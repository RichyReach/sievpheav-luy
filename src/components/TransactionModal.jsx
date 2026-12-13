import React, { useState, useEffect } from 'react';
import { X, Trash2, Check, Lock } from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';
import { formatKHR, formatUSD, getTodayStr } from '../utils/format';

export function TransactionModal({
  isOpen,
  onClose,
  onSave,
  onDelete,
  editingTx,
  categories,
  exchangeRate,
  activeUserId,
  users
}) {
  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [categoryId, setCategoryId] = useState('food');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(getTodayStr());

  const isReadOnly = Boolean(editingTx && editingTx.userId !== activeUserId);

  useEffect(() => {
    if (!isOpen) return;
    if (editingTx) {
      setType(editingTx.type);
      setAmount(String(editingTx.amount));
      setCurrency(editingTx.currency);
      setCategoryId(editingTx.categoryId);
      setNote(editingTx.note || '');
      setDate(editingTx.date);
    } else {
      setType('expense');
      setAmount('');
      setCurrency('USD');
      const firstExp = categories.find((c) => c.type === 'expense');
      setCategoryId(firstExp ? firstExp.id : 'food');
      setNote('');
      setDate(getTodayStr());
    }
  }, [isOpen, editingTx, categories]);

  if (!isOpen) return null;

  const filteredCats = categories.filter((c) => c.type === type);

  const handleTypeSwitch = (nextType) => {
    if (isReadOnly) return;
    setType(nextType);
    const first = categories.find((c) => c.type === nextType);
    if (first) setCategoryId(first.id);
  };

  const parsedNum = parseFloat(amount);
  const hasValidAmount = !Number.isNaN(parsedNum) && parsedNum > 0;

  const convertedPreview = hasValidAmount
    ? currency === 'USD'
      ? `≈ ${formatKHR(parsedNum * exchangeRate)}`
      : `≈ ${formatUSD(parsedNum / exchangeRate)}`
    : currency === 'USD'
      ? `អត្រាប្តូរប្រាក់ $1 = ${exchangeRate.toLocaleString('en-US')} ៛`
      : `អត្រាប្តូរប្រាក់ ${exchangeRate.toLocaleString('en-US')} ៛ = $1`;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isReadOnly || !hasValidAmount) return;

    onSave({
      id: editingTx ? editingTx.id : `tx-${Date.now()}`,
      userId: editingTx ? editingTx.userId : activeUserId,
      type,
      amount: parsedNum,
      currency,
      categoryId,
      note: note.trim(),
      date
    });
    onClose();
  };

  const owner = editingTx ? users[editingTx.userId] : users[activeUserId];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>
            {isReadOnly
              ? 'ព័ត៌មានលម្អិតកំណត់ត្រាដៃគូ'
              : editingTx
                ? 'កែសម្រួលកំណត់ត្រា'
                : 'កត់ចំណូល ឬ ចំណាយថ្មី'}
          </h3>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="បិទ">
            <X size={18} />
          </button>
        </div>

        {isReadOnly && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 12,
              background: 'var(--partner-soft)',
              color: 'var(--partner)',
              fontSize: 13,
              fontWeight: 500
            }}
          >
            <Lock size={16} />
            <span>
              កត់ត្រាដោយ <strong>{owner?.name}</strong> — អ្នកអាចមើលបាន តែមិនអាចកែ ឬលុបកំណត់ត្រាផ្ទាល់ខ្លួនរបស់ដៃគូបានទេ។
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
          {/* Type Switch */}
          <div className="type-toggle">
            <button
              type="button"
              className={`type-toggle-btn ${type === 'expense' ? 'active-exp' : ''}`}
              onClick={() => handleTypeSwitch('expense')}
              disabled={isReadOnly}
            >
              ចំណាយ
            </button>
            <button
              type="button"
              className={`type-toggle-btn ${type === 'income' ? 'active-inc' : ''}`}
              onClick={() => handleTypeSwitch('income')}
              disabled={isReadOnly}
            >
              ចំណូល
            </button>
          </div>

          {/* Big Amount Box */}
          <div className="amount-input-panel">
            <div className="amount-input-row">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                className="amount-big-input"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={isReadOnly}
                required
              />
              <div className="curr-switch">
                <button
                  type="button"
                  className={currency === 'USD' ? 'active' : ''}
                  onClick={() => !isReadOnly && setCurrency('USD')}
                >
                  $
                </button>
                <button
                  type="button"
                  className={currency === 'KHR' ? 'active' : ''}
                  onClick={() => !isReadOnly && setCurrency('KHR')}
                >
                  ៛
                </button>
              </div>
            </div>
            <div className="num" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {convertedPreview}
            </div>
          </div>

          {/* Category Grid */}
          <div className="field">
            <label>ជ្រើសរើសប្រភេទ</label>
            <div className="cat-select-grid">
              {filteredCats.map((cat) => {
                const selected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`cat-tile ${selected ? 'selected' : ''}`}
                    onClick={() => !isReadOnly && setCategoryId(cat.id)}
                    disabled={isReadOnly}
                  >
                    <span
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        background: `${cat.color}18`,
                        color: cat.color,
                        display: 'grid',
                        placeItems: 'center'
                      }}
                    >
                      <CategoryIcon name={cat.icon} size={17} />
                    </span>
                    <span style={{ lineHeight: 1.35 }}>{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Note (2-line textarea on top) & Date (below, full width — zero overlap) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label>ចំណាំ (ស្រេចចិត្ត)</label>
              <textarea
                rows={2}
                className="input"
                style={{ resize: 'vertical', minHeight: 68, lineHeight: 1.55 }}
                placeholder="ឧ. ទិញម្ហូបផ្សារ និងផ្លែឈើសម្រាប់ពេលល្ងាច..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={isReadOnly}
              />
            </div>
            <div className="field">
              <label>កាលបរិច្ឆេទ</label>
              <input
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isReadOnly}
                required
              />
            </div>
          </div>

          {/* Actions */}
          {!isReadOnly && (
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              {editingTx && (
                <button
                  type="button"
                  className="btn btn-danger-soft"
                  onClick={() => {
                    onDelete(editingTx.id);
                    onClose();
                  }}
                >
                  <Trash2 size={16} />
                  លុប
                </button>
              )}
              <button
                type="submit"
                className="btn btn-primary"
                style={{ flex: 1, opacity: hasValidAmount ? 1 : 0.55 }}
                disabled={!hasValidAmount}
              >
                <Check size={17} />
                {editingTx ? 'រក្សាទុកការកែសម្រួល' : 'រក្សាទុកកំណត់ត្រា'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
