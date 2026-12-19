/**
 * The backend answers in English. Known messages are translated here (by pattern, with the
 * dynamic part passed along); anything unknown is shown as the server wrote it.
 */
const PATTERNS: Array<[RegExp, string, ((m: RegExpMatchArray, date: (d: string) => string) => Record<string, string>)?]> = [
  [/^This account is in use\. Disable it instead/, 'serverMsg.accountInUseDelete'],
  [/^This account is already in use: only its name/, 'serverMsg.accountInUseEdit'],
  [/^Disable the child accounts first/, 'serverMsg.disableChildrenFirst'],
  [/^Enable the parent account first/, 'serverMsg.enableParentFirst'],
  [/^The parent account is disabled/, 'serverMsg.parentDisabled'],
  [/^Only level 3 accounts can require/, 'serverMsg.onlyLevel3Detail'],
  [/^The code must start with the parent code \((.+?)\)/, 'serverMsg.codeFollowsParent', (m) => ({ code: m[1]! })],
  [/^The code "(.+?)" is reserved for the system/, 'serverMsg.reservedCode', (m) => ({ code: m[1]! })],
  [/has already been taken/, 'serverMsg.taken'],
  [/^Nothing to update/, 'serverMsg.nothingToUpdate'],
  [/^Ticket not found/, 'support.notFound'],
  [/^This ticket is closed/, 'support.closedError'],
  [/^Support tickets are not available/, 'support.unavailable'],
  [/^Account not found/, 'serverMsg.notFound'],
  [/^Choose the loan account in the installment settings first|^Choose the loan and interest accounts in the installment settings first/, 'serverMsg.instLoanAccount'],
  [/^Choose the interest expense account in the installment settings first/, 'serverMsg.instInterestExpense'],
  [/^Choose the interest income account in the installment settings first|^Choose the receivable and interest income accounts in the settings first/, 'serverMsg.instInterestIncome'],
  [/^The interest account cannot be one that needs a detail account/, 'serverMsg.instInterestDetail'],
  [/^Choose the lender: the loan account needs one|^This loan has no lender/, 'serverMsg.instLender'],
  [/^Choose the customer\./, 'serverMsg.instCustomer'],
  [/^Choose a sales invoice of this customer/, 'serverMsg.instInvoice'],
  [/^Add between 1 and 360 installments/, 'serverMsg.instCount'],
  [/^The amount must be more than zero/, 'serverMsg.instAmount'],
  [/^The interest cannot be more than the installment/, 'serverMsg.instInterestBig'],
  [/^The due dates must be in order/, 'serverMsg.instDueOrder'],
  [/^The installments without their interest must add up/, 'serverMsg.instSum'],
  [/^This plan is cancelled|^This plan is already cancelled/, 'serverMsg.instPlanCancelled'],
  [/^This installment is already paid/, 'serverMsg.instPaid'],
  [/^This installment is not paid/, 'serverMsg.instNotPaid'],
  [/^Installment plan not found|^Installment not found/, 'serverMsg.instNotFound'],
  [/^The date cannot be before the start of the plan/, 'serverMsg.instBeforeStart'],
  [/^An installment is already paid: take its payment back first/, 'serverMsg.instHasPaid'],
  [/^Choose where the money came in/, 'serverMsg.instWhere'],
  [/^This entry was made by an installment plan/, 'serverMsg.instEntry'],
  [/^A closed fiscal year cannot be edited/, 'serverMsg.yearClosedEdit'],
  [/^Dates can no longer be changed/, 'serverMsg.yearHasEntriesDates'],
  [/^A closed fiscal year cannot be deleted/, 'serverMsg.yearClosedDelete'],
  [/^This fiscal year has entries and cannot be deleted/, 'serverMsg.yearHasEntriesDelete'],
  [/^This fiscal year is already closed/, 'serverMsg.yearAlreadyClosed'],
  [/^This fiscal year is not closed/, 'serverMsg.yearNotClosed'],
  [/^The fiscal year cannot be closed yet/, 'serverMsg.yearCannotClose'],
  [/^The end date must be after the start date/, 'serverMsg.endAfterStart'],
  [/^A fiscal year cannot be longer than (\d+) days/, 'serverMsg.yearTooLong', (m) => ({ n: m[1]! })],
  [/^This record already exists/, 'serverMsg.dbExists'],
  [/^A referenced record does not exist/, 'serverMsg.dbReference'],
  [/^A value violates a database rule/, 'serverMsg.dbRule'],
  [/^A business rule was violated/, 'serverMsg.dbBusiness'],
  [/^Posting is locked up to (\d{4}-\d{2}-\d{2})/, 'serverMsg.lockSoft', (m, date) => ({ date: date(m[1]!) })],
  [/^The books are hard-locked up to (\d{4}-\d{2}-\d{2}): nothing dated on or before/, 'serverMsg.lockHardCreate', (m, date) => ({ date: date(m[1]!) })],
  [/^The books are hard-locked up to (\d{4}-\d{2}-\d{2}): this entry can no longer/, 'serverMsg.lockHardEntry', (m, date) => ({ date: date(m[1]!) })],
  [/^The books are hard-locked up to (\d{4}-\d{2}-\d{2}): the lines of this entry/, 'serverMsg.lockHardLines', (m, date) => ({ date: date(m[1]!) })],
  [/^The books are hard-locked up to (\d{4}-\d{2}-\d{2}): a fiscal year cannot start/, 'serverMsg.lockHardYearStart', (m, date) => ({ date: date(m[1]!) })],
  [/^The books are hard-locked up to (\d{4}-\d{2}-\d{2}): this fiscal year cannot be deleted/, 'serverMsg.lockHardYearDelete', (m, date) => ({ date: date(m[1]!) })],
  [/^The books are hard-locked up to (\d{4}-\d{2}-\d{2}): the dates of this fiscal year/, 'serverMsg.lockHardYearDates', (m, date) => ({ date: date(m[1]!) })],
  [/^The books are hard-locked up to (\d{4}-\d{2}-\d{2}): this fiscal year cannot be reopened/, 'serverMsg.lockHardYearReopen', (m, date) => ({ date: date(m[1]!) })],
  [/^The lock history cannot be changed/, 'serverMsg.lockHistory'],
  [/^The lock settings cannot be deleted/, 'serverMsg.lockSettings'],
  [/^The hard lock can only move forward/, 'serverMsg.lockHardForward'],
  [/^A hard lock needs its recorded event/, 'serverMsg.lockNeedEvent'],
  [/^A soft lock change needs its recorded event/, 'serverMsg.lockNeedEvent'],
  [/^Year-end entries are posted for this fiscal year\. Reverse them/, 'serverMsg.yearEndPostedBlock'],
  [/^This fiscal year overlaps fiscal year "(.+?)" \((\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})\)/, 'serverMsg.yearOverlap', (m, date) => ({ title: m[1]!, from: date(m[2]!), to: date(m[3]!) })],
  [/^This fiscal year overlaps another one/, 'serverMsg.yearOverlapOther'],
  [/^Fiscal year not found/, 'serverMsg.yearNotFound'],
  [/^Each line must have either a debit or a credit/, 'serverMsg.lineAmount'],
  [/^The fiscal year does not exist or is closed/, 'serverMsg.entryYearClosed'],
  [/^Entry is already posted/, 'serverMsg.entryPosted'],
  [/^Entry not found/, 'serverMsg.entryNotFound'],
  [/^Year-end entries are managed from/, 'serverMsg.yearEndManaged'],
  [/^The soft lock already has this date/, 'serverMsg.softSame'],
  [/^The password is incorrect/, 'serverMsg.passwordWrong'],
  [/^Type exactly:/, 'serverMsg.phraseWrong'],
  [/^Read the warnings of the preview/, 'serverMsg.ackWarnings'],
  [/before or equal to today/, 'serverMsg.notFuture'],
  [/must be at least (\d+) characters/, 'serverMsg.minChars', (m) => ({ n: m[1]! })],
  [/^Detail accounts can only be shown at level 3/, 'serverMsg.detailsLevel3'],
  [/^The report has more than (\d+) rows/, 'serverMsg.reportTooBig', (m) => ({ n: m[1]! })],
  [/^The last number must not be before/, 'serverMsg.numberOrder'],
  [/^The cursor is not valid/, 'serverMsg.cursorInvalid'],
  [/^You cannot change your own role or disable your own account/, 'serverMsg.selfChange'],
  [/^At least one active administrator must remain/, 'serverMsg.adminRemains'],
  [/^Use the change-password feature for your own account/, 'serverMsg.selfReset'],
  [/^The password is too long/, 'serverMsg.passwordTooLong'],
  [/^The administrator role always has every permission/, 'serverMsg.adminRoleFixed'],
  [/^A built-in role cannot be renamed/, 'serverMsg.builtInRename'],
  [/^A built-in role cannot be deleted/, 'serverMsg.builtInDelete'],
  [/^This role is used by (\d+) user/, 'serverMsg.roleInUse', (m) => ({ n: m[1]! })],
  [/^A role with this name already exists/, 'serverMsg.roleNameTaken'],
  [/^"([^"]+)" also needs "([^"]+)"/, 'serverMsg.permNeeds', (m) => ({ a: m[1]!, b: m[2]! })],
  [/^The books cannot be hard-locked yet/, 'serverMsg.cannotHardLock'],
  [/^The file has more than (\d+) rows/, 'serverMsg.openingTooMany', (m) => ({ n: m[1]! })],
  [/^The file could not be read/, 'serverMsg.openingUnreadable'],
  [/^The file cannot be imported/, 'serverMsg.openingCannotImport'],
  [/must be a file of type|must be an? .*xlsx/i, 'serverMsg.openingFileType'],
  [/greater than 5120|may not be greater than 5120/i, 'serverMsg.openingFileSize'],
  [/^A fiscal year cannot start inside the hard-locked period/, 'serverMsg.fyHardStart'],
  [/^Dates cannot be changed: this fiscal year starts inside the hard-locked/, 'serverMsg.fyHardDates'],
  [/^This fiscal year starts inside the hard-locked period and cannot be deleted/, 'serverMsg.fyHardDelete'],
  [/^This fiscal year ends inside the hard-locked period .* cannot be reopened/, 'serverMsg.fyHardReopen'],
  [/^Year-end entries already exist/, 'serverMsg.yeAlready'],
  [/^Year-end entries cannot be generated yet/, 'serverMsg.yeCannotGenerate'],
  [/^There is nothing to close in this fiscal year/, 'serverMsg.yeNothing'],
  [/^There are no year-end drafts/, 'serverMsg.yeNoDrafts'],
  [/^The year-end entries are already posted\. Reverse/, 'serverMsg.yePostedReverse'],
  [/^Generate the year-end entries first/, 'serverMsg.yeGenerateFirst'],
  [/^The year-end entries are already posted/, 'serverMsg.yeAlreadyPosted'],
  [/^The year-end entries cannot be posted yet/, 'serverMsg.yeCannotPost'],
  [/^There are no year-end entries to reverse/, 'serverMsg.yeNothingToReverse'],
  [/^The year-end entries are still drafts/, 'serverMsg.yeStillDrafts'],
  [/^Reopen fiscal year "(.+?)" first/, 'serverMsg.yeReopenFirst', (m) => ({ title: m[1]! })],
  // ---- bank reconciliation
  [/^The closing balance does not follow .*should be (-?\d+)\./, 'serverMsg.bankClosing', (m) => ({ n: Number(m[1]).toLocaleString('en-US') })],
  [/^The statement has no lines/, 'serverMsg.bankNoLines'],
  [/^A statement can have at most (\d+) lines/, 'serverMsg.bankTooManyLines', (m) => ({ n: m[1]! })],
  [/^Another statement of this account already covers/, 'serverMsg.bankOverlap'],
  [/^The whole period of the statement must lie inside one fiscal year/, 'serverMsg.bankOneYear'],
  [/^The date of the line is outside the period/, 'serverMsg.bankLineOutside'],
  [/^A line cannot have a zero amount/, 'serverMsg.bankZeroAmount'],
  [/^Choose an active account that can receive entries/, 'serverMsg.bankBadAccount'],
  [/^The end date is before the start date/, 'serverMsg.bankEndBeforeStart'],
  [/^Bank statement not found|^Statement line not found/, 'serverMsg.bankNotFound'],
  [/^This line is already matched/, 'serverMsg.bankLineMatched'],
  [/^The selected lines add up to (-?\d+) but the statement line is (-?\d+)/, 'serverMsg.bankSumMismatch', (m) => ({ a: Number(m[1]).toLocaleString('en-US'), b: Number(m[2]).toLocaleString('en-US') })],
  [/^Some of the lines are already matched/, 'serverMsg.bankLinesTaken'],
  [/^Some of the lines do not belong to this account/, 'serverMsg.bankLinesForeign'],
  [/^Choose at least one line of the books/, 'serverMsg.bankPickOne'],
  [/^This statement is reconciled\. Reopen/, 'serverMsg.bankLocked'],
  [/^(\d+) line\(s\) of the statement are not matched yet/, 'serverMsg.bankNotMatchedYet', (m) => ({ n: m[1]! })],
  [/^The reconciliation does not balance: the difference is (-?\d+)/, 'serverMsg.bankNotBalanced', (m) => ({ n: Number(m[1]).toLocaleString('en-US') })],
  [/^A later statement of this account exists/, 'serverMsg.bankLaterExists'],
  [/^This statement is not reconciled/, 'serverMsg.bankNotReconciled'],
  [/^This line has no match/, 'serverMsg.bankNoMatch'],
  [/^None of these lines was marked as cleared/, 'serverMsg.bankNoCleared'],
  [/^Some of the lines were matched by someone else/, 'serverMsg.bankRace'],
  // ---- treasury (cheques)
  [/^Set the account "[^"]+" in the treasury settings first/, 'serverMsg.trSettings'],
  [/^This cheque number already exists for this bank/, 'serverMsg.trNumberTaken'],
  [/^This Sayad id already exists/, 'serverMsg.trSayadTaken'],
  [/^The cheque is "[^"]+": "[^"]+" is possible only from/, 'serverMsg.trWrongStatus'],
  [/^A (received|issued) cheque has no action/, 'serverMsg.trNoAction'],
  [/^No fiscal year covers this date/, 'serverMsg.trNoYear'],
  [/^The fiscal year of this date is closed/, 'serverMsg.trYearClosed'],
  [/^Cheque not found/, 'serverMsg.trNotFound'],
  [/^The bank account the cheque is drawn on is required/, 'serverMsg.trBankRequired'],
  [/^This account needs a detail account|^The account of the cheques needs a detail account/, 'serverMsg.trDetailRequired'],
  [/^The detail account does not exist/, 'serverMsg.trDetailMissing'],
  [/^The cheque has no bank account/, 'serverMsg.trNoBank'],
  [/due date.* after or equal to/i, 'serverMsg.trDueBeforeIssue'],
  [/^Voucher not found/, 'serverMsg.trVoucherNotFound'],
  [/^Choose one of your cash or bank accounts/, 'serverMsg.quickMoney'],
  [/^Choose an income account/, 'serverMsg.quickIncomeAccount'],
  [/^Choose an expense account/, 'serverMsg.quickExpenseAccount'],
  [/^Quick entry not found/, 'serverMsg.quickNotFound'],
  [/^This code is already used/, 'serverMsg.codeUsed'],
  [/^There is not enough stock of "(.+)" in this warehouse: (.+) available/, 'serverMsg.stockShort', (m) => ({ name: m[1]!, qty: m[2]! })],
  [/^Choose an active warehouse/, 'serverMsg.invWarehouse'],
  [/^The two warehouses must be different/, 'serverMsg.invSameWarehouse'],
  [/^Choose the inventory account in the inventory settings first/, 'serverMsg.invNoAccount'],
  [/^Choose an active product/, 'serverMsg.invProduct'],
  [/^Enter the cost of one unit/, 'serverMsg.invCost'],
  [/^The costing method cannot be changed/, 'serverMsg.invMethodLocked'],
  [/^This item has stock movements/, 'serverMsg.invHasMovements'],
  [/^Stock document not found/, 'serverMsg.invDocNotFound'],
  [/^Product not found/, 'serverMsg.invProductNotFound'],
  [/^This entry was made by a stock document/, 'serverMsg.invEntryManaged'],
  [/^This entry was made by an invoice/, 'serverMsg.invoiceEntryManaged'],
  [/^Invoice not found/, 'serverMsg.invoiceNotFound'],
  [/^This invoice is already cancelled/, 'serverMsg.invoiceCancelled'],
  [/^Choose the invoice accounts in the invoice settings first/, 'serverMsg.invoiceSettings'],
  [/^Choose the VAT account in the invoice settings first/, 'serverMsg.invoiceVatAccount'],
  [/^Choose a customer or supplier/, 'serverMsg.invoiceParty'],
  [/^The due date cannot be before the invoice date/, 'serverMsg.invoiceDue'],
  [/^The discount is more than the amount of the line/, 'serverMsg.invoiceDiscount'],
  [/^The total of the invoice must be more than zero/, 'serverMsg.invoiceZero'],
  [/^The paid amount is more than the total of the invoice/, 'serverMsg.invoicePaidMore'],
  [/^The goods of this document were already used/, 'serverMsg.invoiceGoodsUsed'],
  [/^The return date cannot be before/, 'serverMsg.returnDate'],
  [/^This line does not belong to the invoice/, 'serverMsg.returnForeignLine'],
  [/^Use each line once/, 'serverMsg.returnLineTwice'],
  [/^You can return at most (.+?) of this line/, 'serverMsg.returnTooMuch', (m) => ({ qty: m[1]! })],
  [/^The refund is more than the total of the return/, 'serverMsg.returnRefundMore'],
  [/^This invoice has returns/, 'serverMsg.invoiceHasReturns'],
  [/^This account must require a detail account/, 'serverMsg.invoiceNeedDetail'],
  [/^This account must not require a detail account/, 'serverMsg.invoiceNoDetail'],
  [/^This quick entry is already cancelled/, 'serverMsg.quickCancelled'],
  [/^This entry was made by quick entry/, 'serverMsg.quickManaged'],
  [/^This voucher is already cancelled/, 'serverMsg.trVoucherCancelled'],
  [/^The amount of the voucher must be above zero/, 'serverMsg.trVoucherAmount'],
  [/^This account is not one of the cash and bank accounts/, 'serverMsg.trVoucherNotMoney'],
  [/^A petty cash fund with this name already exists/, 'serverMsg.trPettyNameTaken'],
  [/^The ceiling cannot be below/, 'serverMsg.trPettyCeilingLow'],
  [/^This would take the fund above its ceiling/, 'serverMsg.trPettyAboveCeiling'],
  [/^The fund has less cash in hand/, 'serverMsg.trPettyNoCash'],
  [/^Only an empty fund with no open expenses/, 'serverMsg.trPettyCloseBlocked'],
  [/^(Fund|Expense|Settlement) not found/, 'serverMsg.trPettyNotFound'],
  [/^This fund is closed/, 'serverMsg.trPettyClosed'],
  [/^Only an expense that is not settled/, 'serverMsg.trPettyExpenseNotOpen'],
  [/^This settlement is already cancelled/, 'serverMsg.trPettySettleCancelled'],
  [/^The settlement cannot be cancelled now/, 'serverMsg.trPettyOverdrawn'],
  [/^There are no open expenses to settle/, 'serverMsg.trPettyNothingOpen'],
  [/^Some of these expenses are not open expenses/, 'serverMsg.trPettyForeignExpenses'],
  [/^A cheque book with this name already exists/, 'serverMsg.trBookNameTaken'],
  [/^Some of these cheque numbers already exist/, 'serverMsg.trBookNumbersTaken'],
  [/^Cheque (book|leaf) not found/, 'serverMsg.trBookNotFound'],
  [/^Only an unused leaf can be voided/, 'serverMsg.trLeafNotUnused'],
  [/^This cheque book is (already )?closed/, 'serverMsg.trBookClosed'],
  [/^A cheque leaf can be used only for an issued cheque/, 'serverMsg.trLeafIssuedOnly'],
  [/^This cheque leaf is already used or voided/, 'serverMsg.trLeafUsed'],
]

export function useErrorText() {
  const { t } = useI18n()
  const fmt = useFormat()

  function text(message: string): string {
    for (const [re, key, params] of PATTERNS) {
      const m = message.match(re)
      if (m) return t(key, params ? params(m, fmt.date) : {})
    }
    return message
  }

  /** A 5xx answer: say what is wrong when the server tells (debug mode), otherwise say it is the server's fault */
  function serverText(err: ApiError): string {
    const raw = `${err.exception ?? ''} ${err.message ?? ''}`
    if (/database "[^"]*" does not exist|SQLSTATE\[3D000\]/i.test(raw)) return t('errors.dbMissing')
    if (/password authentication failed|SQLSTATE\[28P01\]/i.test(raw)) return t('errors.dbAuth')
    if (/SQLSTATE\[(08006|08001|08004)\]|\[2002\]|connection refused|could not connect|connection to server/i.test(raw)) return t('errors.dbDown')
    if (/relation "[^"]*" does not exist|SQLSTATE\[42P01\]|undefined table/i.test(raw)) return t('errors.tableMissing')
    if (err.exception) {
      const cls = err.exception.split('\\').pop() ?? err.exception
      const msg = err.message.replace(/\s+/g, ' ').trim()
      return t('errors.serverDetail', { detail: `${cls}: ${msg.length > 160 ? `${msg.slice(0, 160)}…` : msg}` })
    }
    return t('errors.server')
  }

  /** A message that tells the user nothing (the framework's own words, or a raw request line) */
  const junk = (m: string) => !m || /^(request failed|server error|not found|unauthenticated\.?|bad request|forbidden|too many requests)$/i.test(m.trim()) || /^\[(GET|POST|PUT|PATCH|DELETE|HEAD)\]/.test(m)

  /** One readable sentence for any error: what happened and, when it helps, what to do */
  function of(e: unknown): string {
    const err = toApiError(e)
    const s = err.status
    if (s === 0) return t('errors.network')
    if (s === 401) return t('errors.sessionExpired')
    if (s === 403) return t('errors.forbidden')
    if (s === 413) return t('errors.tooLarge')
    if (s === 429) return t('errors.tooManyAttempts')
    if (s === 502 || s === 503 || s === 504) return err.exception ? serverText(err) : t('errors.unavailable')
    if (s >= 500) return serverText(err)
    if (s === 404 && junk(err.message)) return t('errors.notFound')
    // a form the server rejected: say the first thing that is wrong, in the user's language
    const first = Object.values(err.errors)[0]?.[0]
    if (first) return text(first)
    if (junk(err.message)) return t('errors.unknown', { status: s || '—' })
    return text(err.message)
  }

  return { text, of }
}