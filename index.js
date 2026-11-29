require('./env'); // يقرأ .env
const {
  Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags, Options
} = require('discord.js');

/* تقليل استهلاك الذاكرة: ما نخزّن إلا اللي يحتاجه البوت فعلاً */
const LEAN = {
  makeCache: Options.cacheWithLimits({ MessageManager: 0, GuildEmojiManager: 0, GuildStickerManager: 0, StageInstanceManager: 0, GuildScheduledEventManager: 0, GuildInviteManager: 0, GuildBanManager: 0, PresenceManager: 0, ReactionManager: 0, ReactionUserManager: 0, GuildMemberManager: { maxSize: 100, keepOverLimit: m => m.id === m.client.user?.id } }),
  sweepers: { users: { interval: 3600, filter: () => u => u.id !== u.client.user?.id } },
};


const TOKEN = process.env.DISCORD_TOKEN;
if (!TOKEN) {
  console.error('❌ ضع التوكن في متغير البيئة DISCORD_TOKEN');
  process.exit(1);
}

const client = new Client({ ...LEAN, intents: [GatewayIntentBits.Guilds] });

// /rolepanel — ينشئ رسالة بأزرار، كل زر يعطي/يسحب رتبة
const builder = new SlashCommandBuilder()
  .setName('rolepanel')
  .setDescription('إنشاء لوحة رتب بأزرار')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
  .addStringOption((o) => o.setName('title').setDescription('عنوان اللوحة').setRequired(true).setMaxLength(100))
  .addRoleOption((o) => o.setName('role1').setDescription('الرتبة 1').setRequired(true));
for (let n = 2; n <= 10; n++) builder.addRoleOption((o) => o.setName(`role${n}`).setDescription(`الرتبة ${n}`));
builder.addStringOption((o) => o.setName('description').setDescription('وصف اللوحة').setMaxLength(500));

client.once('ready', async () => {
  for (const guild of client.guilds.cache.values()) await guild.commands.set([builder.toJSON()]).catch(() => {});
  console.log(`✅ تم تسجيل الدخول: ${client.user.tag}`);
});

client.on('interactionCreate', async (i) => {
  const hidden = MessageFlags.Ephemeral;

  if (i.isChatInputCommand() && i.commandName === 'rolepanel') {
    const roles = [];
    for (let n = 1; n <= 10; n++) {
      const r = i.options.getRole(`role${n}`);
      if (r && !roles.some((x) => x.id === r.id)) roles.push(r);
    }
    const bad = roles.find((r) => r.managed || r.id === i.guild.id || !r.editable);
    if (bad) return i.reply({ content: `ما أقدر أتحكم برتبة ${bad} — لازم تكون أقل من رتبة البوت وليست رتبة بوت أو @everyone.`, flags: hidden });

    // الزر يحمل آيدي الرتبة داخله، فاللوحة تبقى شغالة حتى بعد إعادة تشغيل البوت
    const rows = [];
    for (let k = 0; k < roles.length; k += 5) {
      rows.push(new ActionRowBuilder().addComponents(
        roles.slice(k, k + 5).map((r) => new ButtonBuilder().setCustomId(`rr:${r.id}`).setLabel(r.name).setStyle(ButtonStyle.Secondary))));
    }
    const embed = new EmbedBuilder().setColor(0x2b2d31).setTitle(i.options.getString('title'))
      .setDescription(i.options.getString('description') || 'اضغط على الزر لأخذ الرتبة، واضغط مرة ثانية لإزالتها.');
    await i.channel.send({ embeds: [embed], components: rows });
    return i.reply({ content: '✅ تم إنشاء اللوحة.', flags: hidden });
  }

  if (i.isButton() && i.customId.startsWith('rr:')) {
    const role = i.guild.roles.cache.get(i.customId.slice(3));
    if (!role) return i.reply({ content: 'هذه الرتبة لم تعد موجودة.', flags: hidden });
    try {
      if (i.member.roles.cache.has(role.id)) {
        await i.member.roles.remove(role);
        return i.reply({ content: `➖ تمت إزالة الرتبة ${role}`, flags: hidden });
      }
      await i.member.roles.add(role);
      return i.reply({ content: `➕ حصلت على الرتبة ${role}`, flags: hidden });
    } catch {
      return i.reply({ content: 'تعذّر تعديل الرتبة — تأكد أن رتبة البوت أعلى منها.', flags: hidden });
    }
  }
});

client.on('guildCreate', (g) => g.commands.set([builder.toJSON()]).catch(() => {})); // سيرفر جديد ياخذ الأمر بدون إعادة تشغيل
process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e));
client.login(TOKEN);
