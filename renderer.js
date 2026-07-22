const els = {
	blockCost: document.getElementById('blockCost'),
	progressFill: document.getElementById('progressFill'),
	timeRemaining: document.getElementById('timeRemaining'),
	burnRate: document.getElementById('burnRate'),
	tokenCount: document.getElementById('tokenCount'),
	dailyCost: document.getElementById('dailyCost'),
	content: document.getElementById('content'),
	emptyState: document.getElementById('emptyState'),
	errorState: document.getElementById('errorState'),
	updatedAt: document.getElementById('updatedAt'),
	refreshBtn: document.getElementById('refreshBtn'),
	closeBtn: document.getElementById('closeBtn'),
};

function formatUSD(value) {
	if (typeof value !== 'number' || Number.isNaN(value)) return '--';
	return `$${value.toFixed(2)}`;
}

function formatTokens(value) {
	if (typeof value !== 'number' || Number.isNaN(value)) return '--';
	if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
	if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
	return String(value);
}

function formatMinutes(mins) {
	if (typeof mins !== 'number' || Number.isNaN(mins) || mins < 0) return '--';
	const h = Math.floor(mins / 60);
	const m = Math.round(mins % 60);
	if (h > 0) return `剩餘 ${h}小時${m}分`;
	return `剩餘 ${m}分`;
}

function setVisible(el, visible) {
	el.classList.toggle('hidden', !visible);
}

function render(data) {
	const { block, daily, error, fetchedAt } = data;

	if (block) {
		setVisible(els.emptyState, false);
		els.content.classList.remove('dimmed');

		els.blockCost.textContent = formatUSD(block.costUSD);

		const start = new Date(block.startTime).getTime();
		const end = new Date(block.endTime).getTime();
		const now = Date.now();
		let pct = 0;
		if (end > start) {
			pct = ((now - start) / (end - start)) * 100;
			pct = Math.max(0, Math.min(100, pct));
		}
		els.progressFill.style.width = `${pct.toFixed(1)}%`;

		const remainingMinutes = block.projection ? block.projection.remainingMinutes : null;
		els.timeRemaining.textContent = formatMinutes(remainingMinutes);

		const costPerHour = block.burnRate ? block.burnRate.costPerHour : null;
		els.burnRate.textContent =
			typeof costPerHour === 'number' ? `${formatUSD(costPerHour)}/hr` : '--';

		els.tokenCount.textContent = formatTokens(block.totalTokens);
	} else {
		els.blockCost.textContent = '--';
		els.progressFill.style.width = '0%';
		els.timeRemaining.textContent = '--';
		els.burnRate.textContent = '--';
		els.tokenCount.textContent = '--';
		setVisible(els.emptyState, !error);
	}

	els.dailyCost.textContent = daily ? formatUSD(daily.totalCost) : '--';

	if (error) {
		els.errorState.textContent = error;
		setVisible(els.errorState, true);
	} else {
		setVisible(els.errorState, false);
	}

	const time = new Date(fetchedAt).toLocaleTimeString('zh-TW', { hour12: false });
	els.updatedAt.textContent = `更新於 ${time}`;
}

window.api.onUsageUpdate(render);

els.refreshBtn.addEventListener('click', () => {
	els.updatedAt.textContent = '更新中…';
	window.api.refresh();
});

els.closeBtn.addEventListener('click', () => {
	window.api.hideWindow();
});
