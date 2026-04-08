'use client';

import { useState } from 'react';
import { X, AlertCircle, MessageSquare, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ga4FeedbackSubmit, ga4ReportIssue } from '@/lib/utils/ga4';

export default function FeedbackModal({ isOpen, onClose, type = 'general_feedback', eventSlug = null, eventTitle = null }) {
  const [issueType, setIssueType] = useState('');
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          eventSlug,
          eventTitle,
          issueType,
          description,
          rating,
          email: email.trim() || null,
        }),
      });

      if (response.ok) {
        setSuccess(true);
        
        // Track in GA4
        if (type === 'event_issue') {
          ga4ReportIssue(issueType, eventSlug);
        }
        ga4FeedbackSubmit(type, !!email.trim());
        
        setTimeout(() => {
          onClose();
          // Reset form
          setIssueType('');
          setDescription('');
          setEmail('');
          setRating(0);
          setSuccess(false);
        }, 3000);
      }
    } catch (error) {
      console.error('Error submitting feedback:', error);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div 
        className="fixed inset-0 bg-black/50 z-50"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div>
                {type === 'event_issue' ? (
                  <>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <AlertCircle className="h-5 w-5 text-orange-500" />
                      Nahlásit problém
                    </CardTitle>
                    <CardDescription className="mt-1">
                      U akce: <strong>{eventTitle}</strong>
                    </CardDescription>
                  </>
                ) : (
                  <>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <MessageSquare className="h-5 w-5 text-blue-500" />
                      Zpětná vazba
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Pomožte nám zlepšit web
                    </CardDescription>
                  </>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="h-8 w-8 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>

          <CardContent>
            {success ? (
              <div className="text-center py-8">
                <div className="text-5xl mb-3">✓</div>
                <p className="text-lg font-semibold text-green-600 mb-1">
                  Díky za nahlášení!
                </p>
                <p className="text-sm text-gray-600">
                  Zkontrolujeme to do 24 hodin.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {type === 'event_issue' ? (
                  <>
                    {/* Issue Type Radio Buttons */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Co je špatně?</label>
                      <div className="space-y-2">
                        {[
                          { value: 'wrong_date', label: 'Špatné datum nebo čas' },
                          { value: 'wrong_location', label: 'Špatné místo konání' },
                          { value: 'cancelled', label: 'Akce byla zrušena' },
                          { value: 'other', label: 'Jiný problém' },
                        ].map((option) => (
                          <label
                            key={option.value}
                            className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                              issueType === option.value
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <input
                              type="radio"
                              name="issueType"
                              value={option.value}
                              checked={issueType === option.value}
                              onChange={(e) => setIssueType(e.target.value)}
                              className="h-4 w-4 text-blue-600"
                              required
                            />
                            <span className="text-sm">{option.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Description (optional for event issues unless "other") */}
                    {issueType === 'other' && (
                      <div className="space-y-2">
                        <label className="text-sm font-medium">
                          Popis problému <span className="text-red-500">*</span>
                        </label>
                        <Textarea
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Popište prosím problém..."
                          rows={3}
                          required
                          className="resize-none"
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {/* Rating Stars */}
                    <div className="space-y-3">
                      <label className="text-sm font-medium">
                        Jak hodnotíte web?
                      </label>
                      <div className="flex items-center justify-center gap-1 py-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            onMouseEnter={() => setHoveredRating(star)}
                            onMouseLeave={() => setHoveredRating(0)}
                            className="transition-transform hover:scale-110 focus:outline-none"
                          >
                            <Star
                              className={`h-10 w-10 ${
                                star <= (hoveredRating || rating)
                                  ? 'fill-yellow-400 text-yellow-400'
                                  : 'text-gray-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <div className="flex justify-between text-xs text-gray-500 px-2">
                        <span>Špatný</span>
                        <span>Skvělý</span>
                      </div>
                    </div>

                    {/* General Feedback */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium">
                        Co by šlo zlepšit? <span className="text-gray-400">(volitelné)</span>
                      </label>
                      <Textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Vaše návrhy..."
                        rows={3}
                        className="resize-none"
                      />
                    </div>
                  </>
                )}

                {/* Email (optional) */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    Email <span className="text-gray-400">(volitelně)</span>
                  </label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="vas@email.cz"
                    className="h-10"
                  />
                </div>

                {/* Buttons */}
                <div className="flex flex-col gap-2 pt-2">
                  <Button
                    type="submit"
                    disabled={submitting || (type === 'event_issue' && !issueType)}
                    className="w-full"
                    size="lg"
                  >
                    {submitting ? 'Odesílám...' : 'Odeslat zpětnou vazbu'}
                  </Button>
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={submitting}
                    className="text-sm text-gray-600 hover:text-gray-900 py-2 transition-colors disabled:opacity-50"
                  >
                    Zrušit
                  </button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
