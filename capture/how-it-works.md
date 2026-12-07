# How it works

Deep mode: what the site's JavaScript is made of and what its start page did while we watched.

## Its JavaScript

Analysed 38 script(s) from https://cloud.mixpost.app/p/login: 37 module(s), 18 endpoint(s), 0 route(s), bundled with vite.

Evidence ev_c5a987f0ec342b1a6c8ab772f8a9c374aea50acd314ccd6b1f7d97e42cfb5198.

```json
{
  "api_operations": [],
  "app_kind": "unknown",
  "bundlers": [
    "vite"
  ],
  "edges": [
    {
      "from": "event:cloud.mixpost.app/js/support.js#document:click",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/support.js#onDocumentClick@314"
    },
    {
      "from": "event:cloud.mixpost.app/js/support.js#document:inertia:navigate",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/support.js#document.addEventListener(inertia:navigate)@222"
    },
    {
      "from": "event:cloud.mixpost.app/js/support.js#document:keydown",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/support.js#onKeydown@320"
    },
    {
      "from": "event:cloud.mixpost.app/js/support.js#script:error",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/support.js#script.onerror@109"
    },
    {
      "from": "event:cloud.mixpost.app/js/support.js#script:load",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/support.js#script.onload@103"
    },
    {
      "from": "event:cloud.mixpost.app/js/support.js#window:chatwoot:on-message",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/support.js#window.addEventListener(chatwoot:on-message)@213"
    },
    {
      "from": "event:cloud.mixpost.app/js/support.js#window:chatwoot:on-start-conversation",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/support.js#window.addEventListener(chatwoot:on-start-conversation)@205"
    },
    {
      "from": "event:cloud.mixpost.app/js/support.js#window:chatwoot:ready",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/support.js#window.addEventListener(chatwoot:ready)@196"
    },
    {
      "from": "event:cloud.mixpost.app/js/support.js#window:mixpost:ready",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/support.js#register@486"
    },
    {
      "from": "event:cloud.mixpost.app/js/support.js#window:resize",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/support.js#close@285"
    },
    {
      "from": "event:cloud.mixpost.app/js/tracking.js#document:inertia:navigate",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/tracking.js#document.addEventListener(inertia:navigate)@196"
    },
    {
      "from": "event:cloud.mixpost.app/js/tracking.js#script:error",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/tracking.js#onUnavailable@120"
    },
    {
      "from": "event:cloud.mixpost.app/js/tracking.js#script:load",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/tracking.js#script.onload@28"
    },
    {
      "from": "event:cloud.mixpost.app/js/tracking.js#window.__mixpostEmitter:editorToolUsed",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/tracking.js#window.__mixpostEmitter.on(editorToolUsed)@151"
    },
    {
      "from": "event:cloud.mixpost.app/js/tracking.js#window.__mixpostEmitter:upgradeCycleChanged",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/tracking.js#window.__mixpostEmitter.on(upgradeCycleChanged)@160"
    },
    {
      "from": "event:cloud.mixpost.app/js/tracking.js#window.__mixpostEmitter:upgradePlanChosen",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/js/tracking.js#window.__mixpostEmitter.on(upgradePlanChosen)@156"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost-enterprise/mixpost-extensions-DsWobTuc.js#i:error",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost-enterprise/mixpost-extensions-DsWobTuc.js#i.addEventListener(error)@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost-enterprise/mixpost-extensions-DsWobTuc.js#i:load",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost-enterprise/mixpost-extensions-DsWobTuc.js#e@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost-enterprise/mixpost-extensions-DsWobTuc.js#window:mixpost:ready",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost-enterprise/mixpost-extensions-DsWobTuc.js#$@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/DialogModal-DV9qJ0om.js#document:keydown",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/DialogModal-DV9qJ0om.js#S@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/Notifications-BtF_xSPr.js#ot:navigate",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/Notifications-BtF_xSPr.js#ot.on(navigate)@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/Notifications-BtF_xSPr.js#t:dismissNotifications",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/Notifications-BtF_xSPr.js#L@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/Notifications-BtF_xSPr.js#t:notify",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/Notifications-BtF_xSPr.js#t.on(notify)@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#Tr:historyQuotaExceeded",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#Tr.on(historyQuotaExceeded)@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#Tr:loadDeferredProps",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#Tr.on(loadDeferredProps)@10"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#Tr:missingHistoryItem",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#Tr.on(missingHistoryItem)@10"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X:finish",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X.on(finish)@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X:navigate",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X.on(navigate)@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X:prefetched",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X.on(prefetched)@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X:prefetching",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X.on(prefetching)@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X:start",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X.on(start)@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X:success",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#X.on(success)@10"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#document:inertia:finish",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#document.addEventListener(inertia:finish)@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#document:inertia:progress",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#Zi@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#document:inertia:start",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#document.addEventListener(inertia:start)@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#document:visibilitychange",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#document.addEventListener(visibilitychange)@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#e.signal:abort",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#e.signal.addEventListener(abort)@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#n.on().on().on():errorsChanged",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#n.on().on().on().on(errorsChanged)@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#n.on().on():touchedChanged",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#n.on().on().on(touchedChanged)@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#n.on():validatedChanged",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#n.on().on(validatedChanged)@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#n:abort",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#p@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#n:validatingChanged",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#n.on(validatingChanged)@89"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r.upload:progress",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r.upload.onprogress@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r:abort",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r.onabort@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r:click",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r.addEventListener(click)@10"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r:close",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r.addEventListener(close)@10"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r:error",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r.onerror@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r:load",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js#r.onload@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/_plugin-vue_export-helper-KR41AMv6.js#n:change",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/_plugin-vue_export-helper-KR41AMv6.js#t@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/_plugin-vue_export-helper-KR41AMv6.js#n:transitionend",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/_plugin-vue_export-helper-KR41AMv6.js#i@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#Ot:message",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#Ot.addEventListener(message)@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#a:message",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#a.onmessage@12"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#e:abort",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#i@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h.upload:loadend",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#f@4"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h.upload:progress",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#u@12"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h:abort",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h.onabort@4"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h:error",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h.onerror@4"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h:loadend",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#g@4"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h:progress",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#d@4"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h:readystatechange",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h.onreadystatechange@4"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h:timeout",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#h.ontimeout@4"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#ot:navigate",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#ot.on(navigate)@12"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#ot:start",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#ot.on(start)@12"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#r.signal:abort",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#l@4"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#t:mediaProcessing",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#c@4"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#t:mediaUpdated",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#u@12"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#t:open-limit-dialog",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#r@2"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#window:message",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#u@12"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#window:popstate",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js#window.addEventListener(popstate)@17"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#document:touchend",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#document.addEventListener(touchend)@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#document:touchstart",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#document.addEventListener(touchstart)@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#window:click",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#window.addEventListener(click)@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#window:mousedown",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#window.addEventListener(mousedown)@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#window:mousemove",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#window.addEventListener(mousemove)@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#window:resize",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js#xt@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/preload-helper-vtdUPXYd.js#o:error",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/preload-helper-vtdUPXYd.js#o.addEventListener(error)@1"
    },
    {
      "from": "event:cloud.mixpost.app/vendor/mixpost/assets/preload-helper-vtdUPXYd.js#o:load",
      "kind": "handled-by",
      "to": "fn:cloud.mixpost.app/vendor/mixpost/assets/preload-helper-vtdUPXYd.js#e@1"
    },
    {
      "from": "fn:cloud.mixpost.app/js/support.js#attempt callback@69@69",
      "kind": "uses",
      "to": "storage:localStorage.setItem cloud-support:engaged"
    },
    {
      "from": "fn:cloud.mixpost.app/js/support.js#chatwoot.describeConversation@165",
      "kind": "calls",
      "to": "fn:cloud.mixpost.app/js/support.js#withoutQueryString@72"
    },
    {
      "from": "fn:cloud.mixpost.app/js/support.js#chatwoot.load@84",
      "kind": "listens",
      "to": "event:cloud.mixpost.app/js/support.js#script:error"
    },
    {
      "from": "fn:cloud.mixpost.app/js/support.js#chatwoot.load@84",
      "kind": "listens",
      "to": "event:cloud.mixpost.app/js/support.js#script:load"
    },
    {
      "from": "fn:cloud.mixpost.app/js/support.js#chatwoot.signOut@154",
      "kind": "calls",
      "to": "fn:cloud.mixpost.app/js/support.js#attempt@52"
    },
    {
      "from": "fn:cloud.mixpost.app/js/support.js#chatwoot.whenReady@120",
      "kind": "calls",
      "to": "fn:cloud.mixpost.app/js/support.js#attempt@52"
    },
    {
      "from": "fn:cloud.mixpost.app/js/support.js#choose@337",
      "kind": "calls",
      "to": "fn:cloud.mixpost.app/js/support.js#chatwoot.open@178"
    },
    {
      "from": "fn:cloud.mixpost.app/js/support.js#choose@337",
      "kind": "calls",
      "to": "fn:cloud.mixpost.app/js/support.js#close@285"
    },
    {
      "from": "fn:cloud.mixpost.app/js/support.js#createHelpMenu@270",
      "kind": "calls",
      "to": "fn:cloud.mixpost.app/js/support.js#createState@264"
    },
    {
      "from": "fn:cloud.mixpost.app/js/support.js#createPlatformRequest@444",
      "kind": "calls",
      "to": "fn:cloud.mixpost.app/js/support.js#createState@264"
    },
    {
      "from": "fn:cloud.mixpost.app/js/support.js#document.addEventListener(inertia:navigate)@222",
      "kind": "calls",
```

## Ten seconds of it

Watched https://cloud.mixpost.app/p/login for 10000ms: 0 request outline(s), 0 console entr(y/ies).

Evidence ev_d95607d8074efb9f5d87d53e58873da1f899a7c4d2693a92f7e2ca5ac5a1b103.

```json
{
  "accessibility": null,
  "console": {
    "count": 0,
    "entries": [],
    "has_text": false
  },
  "dom": {
    "attribute_names": [
      "aria-level",
      "aria-live",
      "as",
      "charset",
      "class",
      "content",
      "crossorigin",
      "d",
      "data-appearance",
      "data-appearance-preference",
      "data-inertia",
      "data-page",
      "data-v-app",
      "defer",
      "dir",
      "fill",
      "height",
      "href",
      "id",
      "lang",
      "name",
      "rel",
      "role",
      "rx",
      "scroll-region",
      "src",
      "style",
      "type",
      "viewbox",
      "width",
      "x",
      "xmlns",
      "y"
    ],
    "elements_by_name": {
      "a": 2,
      "body": 1,
      "div": 22,
      "form": 1,
      "head": 1,
      "html": 1,
      "link": 40,
      "meta": 7,
      "path": 1,
      "rect": 3,
      "script": 10,
      "span": 1,
      "style": 3,
      "svg": 1,
      "title": 1
    },
    "text_nodes": 12,
    "total_nodes": 120,
    "truncated": false
  },
  "dropped_events": 0,
  "frame_origins": [
    "https://cloud.mixpost.app"
  ],
  "network": {
    "request_count": 0,
    "requests": []
  },
  "origin": "https://cloud.mixpost.app/p/login",
  "resources": [
    {
      "mime_type": "application/javascript",
      "type": "Script",
      "url": "https://cloud.mixpost.app/js/support.js?v=1796387597"
    },
    {
      "mime_type": "font/woff2",
      "type": "Font",
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Inter-Regular-COLGFB3M.woff2"
    },
    {
      "mime_type": "application/javascript",
      "type": "Script",
      "url": "https://cloud.mixpost.app/js/tracking.js?v=1796387597"
    },
    {
      "mime_type": "font/woff2",
      "type": "Font",
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Inter-Medium-CDhBSFyE.woff2"
    }
  ],
  "scripts": [
    {
      "length": 1288,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/p/login"
    },
    {
      "length": 1110,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/registry-BcpynaaP.js"
    },
    {
      "length": 65,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/WorkspaceUserRole-CzIg-R6V.js"
    },
    {
      "length": 460,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Check-Cy7LjMcu.js"
    },
    {
      "length": 2523,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Internationalization-N7G_TD6J.js"
    },
    {
      "length": 1001,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Input-Bt0Cv99f.js"
    },
    {
      "length": 282,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/useAuth-PM2jLGCI.js"
    },
    {
      "length": 650,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Label-BsDX4V9d.js"
    },
    {
      "length": 532,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/MagnifyingGlassMini-jmSjq_1q.js"
    },
    {
      "length": 1460,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Panel-DVM4Hoy1.js"
    },
    {
      "length": 1500,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Alert-BEbj1y3D.js"
    },
    {
      "length": 2290,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/useNotifications-RbbvAUII.js"
    },
    {
      "length": 968,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Checkbox-D-QJZWc7.js"
    },
    {
      "length": 3953,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Login-BBLqrw1Q.js"
    },
    {
      "length": 545,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/InformationCircle-BCVLozLX.js"
    },
    {
      "length": 459,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Flex-CbhDfgtP.js"
    },
    {
      "length": 901,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/rolldown-runtime-B0Z9INg1.js"
    },
    {
      "length": 370,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/emitter-B2PNRAQn.js"
    },
    {
      "length": 1211,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/preload-helper-vtdUPXYd.js"
    },
    {
      "length": 3906,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/DialogModal-DV9qJ0om.js"
    },
    {
      "length": 531,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/XMarkMini-K7sdDbss.js"
    },
    {
      "length": 1212,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/TertiaryButton-tBG0ES3N.js"
    },
    {
      "length": 499,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/MixpostOutlet-7LhrhRQi.js"
    },
    {
      "length": 5217,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Notifications-BtF_xSPr.js"
    },
    {
      "length": 615,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/Exclamation-BDdAVRgR.js"
    },
    {
      "length": 1378,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/ConfirmationModal-RyH9xSyC.js"
    },
    {
      "length": 1045,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/DangerButton-P_Oos8hE.js"
    },
    {
      "length": 1239,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/PureButton-BSxF7juj.js"
    },
    {
      "length": 45290,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/overrideVDropdown-CoItBFnx.js"
    },
    {
      "length": 12486,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost-enterprise/mixpost-extensions-DsWobTuc.js?id=1796387652"
    },
    {
      "length": 110674,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/en-GB-B78sMxhS.js"
    },
    {
      "length": 56295,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/vue-i18n-euu0RfjE.js"
    },
    {
      "length": 174608,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/app-lubxmHSt.js"
    },
    {
      "length": 151076,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/PrimaryButton-Dofzv1VJ.js"
    },
    {
      "length": 123154,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost/assets/_plugin-vue_export-helper-KR41AMv6.js"
    },
    {
      "length": 5859,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/js/tracking.js?v=1796387597"
    },
    {
      "length": 18344,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/js/support.js?v=1796387597"
    },
    {
      "length": 37584,
      "source_map_url": null,
      "url": "https://cloud.mixpost.app/vendor/mixpost-enterprise/chunks/en-GB-xTRi1mYC.js"
    }
  ],
  "scripts_truncated": false,
  "secret_redactions": 0,
  "storage_keys": null,
  "watch_ms": 10000,
  "websockets": {
    "connections": [],
    "frames": []
  }
}
```
