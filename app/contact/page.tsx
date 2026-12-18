"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n";

export default function ContactPage() {
  const { t } = useLanguage();
  const [submitted, setSubmitted] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="bg-white border border-slate-300 rounded-3xl p-8 shadow-sm space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B1F44]">{t("Contact Us")}</h1>
          <p className="text-sm text-slate-600 mt-1">
            {t("Have a question about a job, payment, or pro verification? Send our team a note.")}
          </p>
        </div>

        {submitted ? (
          <div className="bg-blue-50 border border-blue-200 text-[#0B1F44] p-5 rounded-2xl space-y-2">
            <p className="font-bold text-sm">{t("Message received!")}</p>
            <p className="text-xs text-slate-600">
              {t("Thank you for reaching out. Our TradeLink support team will get back to you shortly.")}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Topic")}</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={t("e.g., Question about a repair request")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("How can we help?")}</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t("Tell us what you need help with...")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
              />
            </div>
            <button
              type="submit"
              className="bg-[#0B1F44] text-white font-semibold text-sm px-6 py-3 rounded-xl hover:bg-blue-800 transition shadow-sm"
            >
              {t("Send Message")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

