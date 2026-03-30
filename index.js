const {
    Client,
    GatewayIntentBits,
    SlashCommandBuilder,
    Routes,
    REST
} = require("discord.js");

const fetch = require("node-fetch");
const express = require("express");

const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

// Store channel per server (temporary)
const guildChannels = new Map();

client.once("ready", () => {
    console.log(`Logged in as ${client.user.tag}`);
});

// 🧾 Slash commands
const commands = [
    new SlashCommandBuilder()
        .setName("channel")
        .setDescription("Set this channel for badge logs"),

    new SlashCommandBuilder()
        .setName("ping")
        .setDescription("Check if bot is alive")
].map(cmd => cmd.toJSON());

const rest = new REST({ version: "10" }).setToken(TOKEN);

// Register commands
(async () => {
    try {
        await rest.put(
            Routes.applicationCommands(CLIENT_ID),
            { body: commands }
        );
        console.log("Commands registered");
    } catch (err) {
        console.error(err);
    }
})();

// 🎯 Handle commands
client.on("interactionCreate", async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    // /channel
    if (interaction.commandName === "channel") {
        if (interaction.guild.ownerId !== interaction.user.id) {
            return interaction.reply({
                content: "Only the server owner can use this.",
                ephemeral: true
            });
        }

        guildChannels.set(interaction.guild.id, interaction.channel.id);

        return interaction.reply({
            content: "✅ Channel set for badge logs.",
            ephemeral: true
        });
    }

    // /ping
    if (interaction.commandName === "ping") {
        return interaction.reply("wassup");
    }
});


// 🚀 Function to send badge message
async function sendToDiscord(username, badgeId) {
    try {
        // (Simple version: only 1 server supported)
        const guildId = [...guildChannels.keys()][0];
        if (!guildId) return;

        const channelId = guildChannels.get(guildId);
        if (!channelId) return;

        const channel = await client.channels.fetch(channelId);
        if (!channel) return;

        // Get badge info
        const res = await fetch(`https://badges.roblox.com/v1/badges/${badgeId}`);
        const badgeData = await res.json();

        const badgeName = badgeData.name || "Unknown Secret";

        // Get image
        const iconRes = await fetch(
            `https://thumbnails.roblox.com/v1/badges/icons?badgeIds=${badgeId}&size=150x150&format=Png`
        );
        const iconData = await iconRes.json();

        const imageUrl = iconData.data?.[0]?.imageUrl;
        const badgeLink = `https://www.roblox.com/badges/${badgeId}`;

        await channel.send({
            content: `🏆 **${username}** has gotten **${badgeName} Secret!**`,
            embeds: [
                {
                    title: badgeName,
                    url: badgeLink,
                    image: imageUrl ? { url: imageUrl } : undefined
                }
            ]
        });

    } catch (err) {
        console.error("Send error:", err);
    }
}

client.login(TOKEN);

// 🌐 EXPRESS SERVER (receives Roblox data)
const app = express();
app.use(express.json());

app.post("/badge", (req, res) => {
    const { username, badgeId } = req.body;

    console.log("Received:", username, badgeId);

    sendToDiscord(username, badgeId);

    res.sendStatus(200);
});

app.listen(3000, () => {
    console.log("Server running on port 3000");
});