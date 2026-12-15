const button = "font-['Oswald'] font-semibold text-[13px] tracking-[0.08em] uppercase px-4 py-3 rounded-sm min-h-[44px] flex items-center justify-center active:scale-[0.98] transition-colors disabled:opacity-40"

export const primaryButton = `${button} bg-[#C8102E] text-white hover:bg-[#A50D24]`
export const secondaryButton = `${button} bg-transparent text-[#1A3A6B] border-2 border-[#1A3A6B] hover:bg-[#EEF2FF]`
export const ghostButton = `${button} bg-transparent text-[#555555] border border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]`
export const labelText = "block font-['Oswald'] font-semibold text-[11px] tracking-[0.08em] uppercase text-[#111111] mb-1.5"
export const field = "w-full border border-[#E5E5E5] focus:border-[#111111] rounded-sm px-4 py-3 font-['DM_Sans'] text-[16px] text-[#111111] placeholder:text-[#999999] outline-none min-h-[44px] bg-white"
export const errorBox = "font-['DM_Sans'] text-[13px] text-[#C8102E] border border-[#C8102E] rounded-sm px-4 py-3"
export const choice = (selected: boolean) =>
  `rounded-sm border min-h-[44px] px-4 py-2.5 font-['DM_Sans'] text-[14px] text-left transition-colors ${selected ? 'border-[#111111] bg-[#111111] text-white' : 'border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'}`
export const pageTitle = "font-['Oswald'] font-bold text-[22px] text-[#111111] uppercase"
export const sectionTitle = "font-['Oswald'] font-semibold text-[16px] text-[#111111] uppercase"
export const bodyText = "font-['DM_Sans'] text-[14px] text-[#555555]"
export const mutedText = "font-['DM_Sans'] text-[13px] text-[#999999]"
